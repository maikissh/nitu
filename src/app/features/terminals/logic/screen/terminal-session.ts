import { computed, signal } from '@angular/core';
import { UnicodeGraphemesAddon } from '@xterm/addon-unicode-graphemes';
import { Terminal } from '@xterm/xterm';

import { Shortcut, TerminalSettings, TerminalShell } from '../../../../data/models';
import { DEFAULT_TERMINAL_SETTINGS } from '../../../../data/settings/terminals/terminal-settings';
import { ProgramStatus, parseProgramStatus } from '../../../../data/terminals/session/program-status';
import {
  TerminalProcessState,
  closeTerminalProcess,
  readWindowsBuild,
} from '../../../../data/terminals/session/terminal-processes';
import { SHORTCUTS } from '../../../../data/values/shortcuts/default-shortcuts';
import { systemFor } from '../../../../data/values/system/system';
import { isKeptInTerminal } from '../../../../shared/shortcuts/shortcuts';
import { failureText } from '../../../../texts/failures';
import { texts } from '../../../../texts/texts';
import { hasSettled } from '../process/paste-readiness';
import { OpenProcess, TerminalProcess } from '../process/terminal-process';
import { asWindowsKeys } from '../process/windows-input';
import {
  ADD_LINE,
  ENTER_KEY,
  ESCAPE_KEY,
  NEW_LINE,
  PASTE_KEY,
  bindClipboard,
} from '../view/terminal-clipboard';
import { bindComposition } from '../view/terminal-composition';
import { terminalFontFamily } from '../view/terminal-font';
import { terminalTheme } from '../view/terminal-theme';
import { leaveAgentSequence } from './screen-reset';
import { loadFont, readToken } from './screen-style';
import { TerminalDrawing } from './terminal-drawing';
import { TerminalLinks } from './terminal-links';

export type { OpenProcess };

const SCROLLBACK_LINES = 10_000;
const PROMPT_QUIET_MS = 300;
const PROMPT_LATEST_MS = 5000;
const PROMPT_CHECK_MS = 50;
const PROGRAM_STATUS_OSC = 7501;
const PROGRESS_OSC = 9;
const PROGRESS_REPORT = /^4;(\d)(;|$)/;
const ESCAPE = '\x1b';
const CONTROL_C = '\x03';
const LINE_BREAK = /\r\n?|\n/;

export interface AgentWatcher {
  reportsStatus: boolean;
  windowsImageKey?: string;
  status: (status: ProgramStatus) => void;
  progress: (state: number) => void;
  title: (title: string) => void;
  interrupted: () => void;
}

export type TypedWatcher = Pick<AgentWatcher, 'status' | 'interrupted'>;

export class TerminalSession {
  readonly element = document.createElement('div');
  private readonly problem = signal<{ opening: boolean; error: unknown } | null>(null);
  readonly failure = computed(() => {
    const problem = this.problem();
    if (!problem) {
      return null;
    }
    const reason = failureText(problem.error);
    return problem.opening ? texts().terminals.openFailed(reason) : reason;
  });
  outputSeen: () => void = () => undefined;
  typed: TypedWatcher | null = null;

  private watcher: AgentWatcher | null = null;
  private readonly xterm: Terminal;
  private readonly links = new TerminalLinks((error) =>
    this.problem.set({ opening: false, error }),
  );
  readonly link = this.links.link;
  private readonly drawing: TerminalDrawing;
  private readonly process: TerminalProcess;
  private readonly encoder = new TextEncoder();
  private startingDone: Promise<unknown> = Promise.resolve();
  private opened = false;
  private reportedAt: number | null = null;
  private disposed = false;
  private font: TerminalSettings;

  constructor(
    readonly project: string,
    readonly id: string,
    cursorBlink = true,
    font: TerminalSettings = DEFAULT_TERMINAL_SETTINGS,
    private readonly shortcuts: () => readonly Shortcut[] = () => SHORTCUTS,
    readonly shell?: TerminalShell,
  ) {
    this.font = font;
    this.element.className = 'terminal-view__screen';
    this.element.dataset['terminal'] = id;
    this.xterm = new Terminal({
      allowProposedApi: true,
      cursorBlink,
      macOptionIsMeta: false,
      scrollback: SCROLLBACK_LINES,
      fontFamily: terminalFontFamily(font.font, readToken('font-family-numeric')),
      fontSize: font.fontSize,
      linkHandler: this.links.handler,
    });
    this.applyTheme();
    if (systemFor(navigator.userAgent) === 'windows') {
      void this.matchWindowsConsole();
    }
    this.drawing = new TerminalDrawing(this.xterm, this.element);
    this.process = new TerminalProcess({
      xterm: this.xterm,
      outputSeen: () => this.outputSeen(),
      written: () => this.problem.set(null),
      writeFailed: (error) => this.problem.set({ opening: false, error }),
    });
    this.xterm.loadAddon(new UnicodeGraphemesAddon());
    this.xterm.unicode.activeVersion = '15-graphemes';
    this.xterm.loadAddon(this.links.addon());
    this.xterm.onData((data) => {
      if (data === ESCAPE || data === CONTROL_C) {
        (this.watcher ?? this.typed)?.interrupted();
      }
      const held = data === ESCAPE && systemFor(navigator.userAgent) === 'windows';
      this.send(this.encoder.encode(held ? ESCAPE_KEY : data));
    });
    this.xterm.onBinary((data) =>
      this.send(Uint8Array.from(data, (character) => character.charCodeAt(0))),
    );
    this.xterm.onTitleChange((title) => this.watcher?.title(title));
    this.xterm.parser.registerOscHandler(PROGRAM_STATUS_OSC, (data) => this.onStatus(data));
    this.xterm.parser.registerOscHandler(PROGRESS_OSC, (data) => this.onProgress(data));
    this.xterm.onResize((size) => this.process.resize(size));
  }

  private async matchWindowsConsole(): Promise<void> {
    const buildNumber = await readWindowsBuild().catch(() => null);
    if (buildNumber && !this.disposed) {
      this.xterm.options.windowsPty = { backend: 'conpty', buildNumber };
    }
  }

  applyTheme(): void {
    this.xterm.options.theme = terminalTheme((name) => readToken(`color-${name}`));
  }

  setCursorBlink(blink: boolean): void {
    this.xterm.options.cursorBlink = blink;
  }

  async setFont(font: TerminalSettings): Promise<void> {
    this.font = font;
    const fontFamily = terminalFontFamily(font.font, readToken('font-family-numeric'));
    await loadFont(font.fontSize, fontFamily);
    if (this.disposed || this.font !== font) {
      return;
    }
    this.xterm.options.fontFamily = fontFamily;
    this.xterm.options.fontSize = font.fontSize;
    this.drawing.fit();
  }

  async show(host: HTMLElement): Promise<boolean> {
    host.append(this.element);
    const { fontFamily, fontSize } = this.xterm.options;
    await loadFont(fontSize!, fontFamily!);
    if (this.disposed || this.element.parentElement !== host) {
      return false;
    }
    if (!this.opened) {
      this.opened = true;
      this.xterm.open(this.element);
      const system = systemFor(navigator.userAgent);
      bindClipboard(
        this.xterm,
        this.element,
        (data) => this.send(this.encoder.encode(data)),
        (event) => isKeptInTerminal(event, this.shortcuts(), system),
        () => this.newLineKeys(),
        () => (system === 'windows' && this.watcher?.windowsImageKey) || PASTE_KEY,
        system,
      );
      if (system === 'linux') {
        bindComposition(this.element, (data) => this.send(this.encoder.encode(data)));
      }
      this.drawing.attach();
    }
    this.drawing.fit();
    this.drawing.start();
    return true;
  }

  hide(): void {
    this.drawing.stop();
    this.link.set(null);
    this.element.remove();
  }

  focus(): void {
    this.xterm.focus();
  }

  get running(): boolean {
    return this.process.running;
  }

  get processId(): number | null {
    return this.process.id;
  }

  get started(): Promise<unknown> {
    return this.startingDone;
  }

  get runsAgent(): boolean {
    return this.watcher !== null;
  }

  start(
    folder: string,
    fallback: string,
    open: OpenProcess,
    exited: () => void,
    watcher: AgentWatcher | null = null,
  ): Promise<{ error: unknown } | null> {
    const started = this.process
      .start(folder, fallback, open, exited, () => {
        this.reportedAt = null;
        this.watcher = watcher;
        this.problem.set(null);
      })
      .then((failure) => {
        if (failure) {
          this.watcher = null;
          this.problem.set({ opening: true, error: failure.error });
        }
        return failure;
      });
    this.startingDone = Promise.all([this.startingDone, started]);
    return started;
  }

  leaveAgent(message: string | null): void {
    this.watcher = null;
    this.xterm.write('', () => {
      const alternate = this.xterm.buffer.active.type === 'alternate';
      this.xterm.write(leaveAgentSequence(alternate, message));
    });
  }

  reportKeptAgent(message: string): void {
    this.problem.set(null);
    this.leaveAgent(message);
  }

  paste(text: string): boolean {
    const ready =
      this.watcher !== null &&
      this.process.id !== null &&
      hasSettled({
        now: Date.now(),
        outputAt: this.process.outputAt,
        reportsStatus: this.watcher.reportsStatus,
        reportedAt: this.reportedAt,
        windows: systemFor(navigator.userAgent) === 'windows',
      }) &&
      this.xterm.modes.bracketedPasteMode;
    if (ready) {
      this.xterm.paste(text);
    }
    return ready;
  }

  async type(text: string, enter: boolean): Promise<void> {
    const since = Date.now();
    const ready = () =>
      this.process.id !== null &&
      this.process.outputAt >= since &&
      Date.now() - this.process.outputAt >= PROMPT_QUIET_MS;
    while (!this.disposed && !ready() && Date.now() - since < PROMPT_LATEST_MS) {
      await new Promise((resolve) => setTimeout(resolve, PROMPT_CHECK_MS));
    }
    if (this.disposed || this.process.id === null) {
      return;
    }
    if (this.shell !== 'cmd' && this.isAtWindowsShell()) {
      this.send(this.encoder.encode(text.split(LINE_BREAK).join(ADD_LINE)));
    } else {
      this.xterm.paste(text);
    }
    if (enter) {
      this.send(this.encoder.encode(ENTER_KEY));
    }
  }

  private newLineKeys(): string {
    if (!this.isAtWindowsShell()) {
      return NEW_LINE;
    }
    return this.shell === 'cmd' ? ENTER_KEY : ADD_LINE;
  }

  private isAtWindowsShell(): boolean {
    return (
      this.watcher === null &&
      !this.xterm.modes.bracketedPasteMode &&
      systemFor(navigator.userAgent) === 'windows'
    );
  }

  readState(): Promise<TerminalProcessState> {
    return this.process.readState();
  }

  dispose(): Promise<void> {
    const process = this.detach();
    return process === null
      ? Promise.resolve()
      : closeTerminalProcess(process).catch(() => undefined);
  }

  detach(): number | null {
    this.disposed = true;
    this.drawing.disconnect();
    this.hide();
    this.xterm.dispose();
    return this.process.detach();
  }

  private send(data: Uint8Array): void {
    this.process.send(data);
  }

  private onStatus(data: string): boolean {
    const watcher = this.watcher ?? this.typed;
    if (!watcher) {
      return true;
    }
    if (data === '?') {
      const reply = `\x1b]${PROGRAM_STATUS_OSC};?\x1b\\`;
      const windows = systemFor(navigator.userAgent) === 'windows';
      this.send(this.encoder.encode(windows ? asWindowsKeys(reply) : reply));
      return true;
    }
    const status = parseProgramStatus(data);
    if (status) {
      if (!status.id) {
        this.reportedAt ??= Date.now();
      }
      watcher.status(status);
    }
    return true;
  }

  private onProgress(data: string): boolean {
    const state = PROGRESS_REPORT.exec(data)?.[1];
    if (state !== undefined) {
      this.watcher?.progress(Number(state));
    }
    return true;
  }
}
