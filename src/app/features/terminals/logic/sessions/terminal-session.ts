import { computed, signal } from '@angular/core';
import { FitAddon } from '@xterm/addon-fit';
import { UnicodeGraphemesAddon } from '@xterm/addon-unicode-graphemes';
import { WebLinksAddon } from '@xterm/addon-web-links';
import { WebglAddon } from '@xterm/addon-webgl';
import { Terminal } from '@xterm/xterm';

import { Shortcut, TerminalSettings, TerminalShell } from '../../../../data/models';
import { folderExists } from '../../../../data/projects/folders/project-folders';
import {
  TerminalProcessState,
  acknowledgeTerminalOutput,
  closeTerminalProcess,
  readTerminalState,
  readWindowsBuild,
  TerminalListeners,
  TerminalSize,
  resizeTerminalProcess,
  writeTerminalProcess,
} from '../../../../data/terminals/session/terminal-processes';
import { DEFAULT_TERMINAL_SETTINGS } from '../../../../data/settings/terminals/terminal-settings';
import { ProgramStatus, parseProgramStatus } from '../../../../data/terminals/session/program-status';
import { isWebLink, openWebLink } from '../../../../data/terminals/session/web-links';
import { systemFor } from '../../../../data/values/system/system';
import { isCommandKeyHeld } from '../../../../data/values/shortcuts/command-key';
import { SHORTCUTS } from '../../../../data/values/shortcuts/default-shortcuts';
import { isKeptInTerminal } from '../../../../shared/shortcuts/shortcuts';
import { failureText } from '../../../../texts/failures';
import { texts } from '../../../../texts/texts';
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

const ACK_EVERY = 64 * 1024;
const FIT_AFTER_MS = 60;
const SCROLLBACK_LINES = 10_000;
const PASTE_QUIET_MS = 1000;
const PASTE_LATEST_MS = 5000;
const PROMPT_QUIET_MS = 300;
const PROMPT_LATEST_MS = 5000;
const PROMPT_CHECK_MS = 50;
const PROGRAM_STATUS_OSC = 7501;
const PROGRESS_OSC = 9;
const PROGRESS_REPORT = /^4;(\d)(;|$)/;
const ESCAPE = '\x1b';
const CONTROL_C = '\x03';
const LINE_BREAK = /\r\n?|\n/;
const LEAVE_ALTERNATE_SCREEN = '\x1b[?1047l';
const RESET_MODES =
  '\x1b[?1000l\x1b[?1002l\x1b[?1003l\x1b[?1006l\x1b[?1004l\x1b[?2004l\x1b[?1l\x1b>\x1b[?25h\x1b[0m\x1b7\x1b[?6l\x1b[r\x1b8\x1b[?7h\r\n';

export interface AgentWatcher {
  reportsStatus: boolean;
  windowsImageKey?: string;
  status: (status: ProgramStatus) => void;
  progress: (state: number) => void;
  title: (title: string) => void;
  interrupted: () => void;
}

export type TypedWatcher = Pick<AgentWatcher, 'status' | 'interrupted'>;

export type OpenProcess = (
  cwd: string,
  size: TerminalSize,
  listeners: TerminalListeners,
) => Promise<number>;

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
  readonly link = signal<string | null>(null);

  outputSeen: () => void = () => undefined;
  typed: TypedWatcher | null = null;

  private watcher: AgentWatcher | null = null;
  private readonly xterm: Terminal;
  private readonly fitting = new FitAddon();
  private readonly observer = new ResizeObserver(() => {
    clearTimeout(this.fitTimer);
    this.fitTimer = setTimeout(() => this.fit(), FIT_AFTER_MS);
  });
  private fitTimer: ReturnType<typeof setTimeout> | undefined;
  private readonly encoder = new TextEncoder();
  private webgl: WebglAddon | null = null;
  private process: number | null = null;
  private early: Uint8Array[] | null = null;
  private starting = false;
  private startingDone: Promise<unknown> = Promise.resolve();
  private opened = false;
  private reportedAt: number | null = null;
  private outputAt = 0;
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
      linkHandler: {
        activate: (event, url) => this.follow(event, url),
        hover: (_event, url) => this.showLink(url),
        leave: () => this.link.set(null),
      },
    });
    this.applyTheme();
    if (systemFor(navigator.userAgent) === 'windows') {
      void this.matchWindowsConsole();
    }
    this.xterm.loadAddon(this.fitting);
    this.xterm.loadAddon(new UnicodeGraphemesAddon());
    this.xterm.unicode.activeVersion = '15-graphemes';
    this.xterm.loadAddon(
      new WebLinksAddon((event, url) => this.follow(event, url), {
        hover: (_event, url) => this.showLink(url),
        leave: () => this.link.set(null),
      }),
    );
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
    this.xterm.onResize((size) => {
      if (this.process !== null) {
        void resizeTerminalProcess(this.process, size).catch(() => undefined);
      }
    });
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
    this.fit();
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
      this.observer.observe(this.element);
    }
    this.fit();
    this.startDrawing();
    return true;
  }

  hide(): void {
    this.webgl?.dispose();
    this.webgl = null;
    this.link.set(null);
    this.element.remove();
  }

  focus(): void {
    this.xterm.focus();
  }

  get running(): boolean {
    return this.process !== null || this.starting;
  }

  get processId(): number | null {
    return this.process;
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
    const started = this.run(folder, fallback, open, exited, watcher);
    this.startingDone = Promise.all([this.startingDone, started]);
    return started;
  }

  private async run(
    folder: string,
    fallback: string,
    open: OpenProcess,
    exited: () => void,
    watcher: AgentWatcher | null,
  ): Promise<{ error: unknown } | null> {
    if (this.process !== null || this.starting || this.disposed) {
      return null;
    }
    this.starting = true;
    this.early = [];
    this.reportedAt = null;
    this.outputAt = 0;
    this.watcher = watcher;
    this.problem.set(null);
    try {
      const cwd = (await folderExists(folder).catch(() => false)) ? folder : fallback;
      const { cols, rows } = this.xterm;
      let unacknowledged = 0;
      let opened!: (id: number) => void;
      const ready = new Promise<number>((resolve) => (opened = resolve));
      const id = await open(
        cwd,
        { cols, rows },
        {
          output: (bytes) => {
            if (this.disposed) {
              return;
            }
            this.outputAt = Date.now();
            this.outputSeen();
            this.xterm.write(bytes, () => {
              unacknowledged += bytes.length;
              if (unacknowledged >= ACK_EVERY) {
                const read = unacknowledged;
                unacknowledged = 0;
                void ready.then((id) => acknowledgeTerminalOutput(id, read));
              }
            });
          },
          exited: () =>
            void ready.then(() => {
              this.process = null;
              if (!this.disposed) {
                exited();
              }
            }),
        },
      );
      if (this.disposed) {
        await closeTerminalProcess(id);
        return null;
      }
      this.process = id;
      opened(id);
      this.sendEarly();
      if (this.xterm.cols !== cols || this.xterm.rows !== rows) {
        void resizeTerminalProcess(id, { cols: this.xterm.cols, rows: this.xterm.rows }).catch(
          () => undefined,
        );
      }
      return null;
    } catch (error) {
      this.watcher = null;
      this.problem.set({ opening: true, error });
      return { error };
    } finally {
      this.early = null;
      this.starting = false;
    }
  }

  leaveAgent(message: string | null): void {
    this.watcher = null;
    this.xterm.write('', () => {
      const alternate = this.xterm.buffer.active.type === 'alternate';
      const error = message ? `\x1b[31m${message}\x1b[0m\r\n` : '';
      this.xterm.write(`${alternate ? LEAVE_ALTERNATE_SCREEN : ''}${RESET_MODES}${error}`);
    });
  }

  reportKeptAgent(message: string): void {
    this.problem.set(null);
    this.leaveAgent(message);
  }

  paste(text: string): boolean {
    const ready =
      this.watcher !== null &&
      this.process !== null &&
      this.hasSettled() &&
      this.xterm.modes.bracketedPasteMode;
    if (ready) {
      this.xterm.paste(text);
    }
    return ready;
  }

  async type(text: string, enter: boolean): Promise<void> {
    const since = Date.now();
    const ready = () =>
      this.process !== null &&
      this.outputAt >= since &&
      Date.now() - this.outputAt >= PROMPT_QUIET_MS;
    while (!this.disposed && !ready() && Date.now() - since < PROMPT_LATEST_MS) {
      await new Promise((resolve) => setTimeout(resolve, PROMPT_CHECK_MS));
    }
    if (this.disposed || this.process === null) {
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
    if (this.process === null) {
      return Promise.resolve({ busy: false, program: null, folder: null });
    }
    return readTerminalState(this.process).catch(() => ({
      busy: null,
      program: null,
      folder: null,
    }));
  }

  dispose(): Promise<void> {
    const process = this.detach();
    return process === null
      ? Promise.resolve()
      : closeTerminalProcess(process).catch(() => undefined);
  }

  detach(): number | null {
    this.disposed = true;
    this.observer.disconnect();
    this.hide();
    this.xterm.dispose();
    const process = this.process;
    this.process = null;
    return process;
  }

  private send(data: Uint8Array): void {
    if (this.process !== null) {
      void writeTerminalProcess(this.process, data).then(
        () => this.problem.set(null),
        (error) => this.problem.set({ opening: false, error }),
      );
    } else {
      this.early?.push(data);
    }
  }

  private sendEarly(): void {
    const early = this.early ?? [];
    this.early = null;
    early.forEach((data) => this.send(data));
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

  private hasSettled(): boolean {
    const now = Date.now();
    const quiet = this.outputAt > 0 && now - this.outputAt >= PASTE_QUIET_MS;
    if (!this.watcher?.reportsStatus) {
      return quiet;
    }
    if (this.reportedAt === null) {
      return quiet && systemFor(navigator.userAgent) === 'windows';
    }
    const since = now - this.reportedAt;
    return since >= PASTE_LATEST_MS || (since >= PASTE_QUIET_MS && quiet);
  }

  private fit(): void {
    if (this.opened && this.element.clientWidth > 0 && this.element.clientHeight > 0) {
      this.fitting.fit();
    }
  }

  private startDrawing(): void {
    if (this.webgl) {
      return;
    }
    const webgl = new WebglAddon();
    try {
      this.xterm.loadAddon(webgl);
    } catch {
      webgl.dispose();
      return;
    }
    webgl.onContextLoss(() => {
      webgl.dispose();
      this.webgl = null;
      this.fit();
    });
    this.webgl = webgl;
    this.fit();
  }

  private showLink(url: string): void {
    this.link.set(isWebLink(url) ? url : null);
  }

  private follow(event: MouseEvent, url: string): void {
    if (isCommandKeyHeld(event, systemFor(navigator.userAgent))) {
      void openWebLink(url).catch((error) => this.problem.set({ opening: false, error }));
    }
  }
}

function asWindowsKeys(text: string): string {
  return Array.from(text, (character) => `\x1b[0;0;${character.charCodeAt(0)};1;0;1_`).join('');
}

function loadFont(size: number, family: string): Promise<unknown> {
  return Promise.resolve(document.fonts?.load(`${size}px ${family}`)).catch(() => undefined);
}

function readToken(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(`--nt-sys-${name}`).trim();
}
