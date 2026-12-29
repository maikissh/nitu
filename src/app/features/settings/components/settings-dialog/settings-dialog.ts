import {
  ChangeDetectionStrategy,
  Component,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  resource,
  signal,
} from '@angular/core';

import { DataStore } from '../../../../data/data-store';
import { IssueBoard, Locale, Theme, TrayIcon } from '../../../../data/models';
import { findProject } from '../../../../data/projects/list/projects';
import { readAppName } from '../../../../data/settings/about/app-name';
import { readAppVersion } from '../../../../data/settings/about/app-version';
import { trayIconImage } from '../../../../data/settings/appearance/tray-icon';
import { TAB_SIZES } from '../../../../data/settings/editor/editor-settings';
import { FONT_SIZES, fontSizeKey } from '../../../../data/settings/appearance/font-sizes';
import { readMonospaceFonts } from '../../../../data/settings/terminals/installed-fonts';
import { openWebLink } from '../../../../data/terminals/session/web-links';
import { Button } from '../../../../shared/button/button';
import { Dialog } from '../../../../shared/dialog/dialog';
import { Icon, IconName } from '../../../../shared/icon/icon';
import { Select } from '../../../../shared/select/select';
import { ThemeApplier } from '../../../../shared/theme/theme-applier';
import { LOCALE_OPTIONS, locale, texts } from '../../../../texts/texts';
import { IssueBoardDialog } from '../../../issues/components/issue-board-dialog/issue-board-dialog';
import { AgentSettingsList } from '../agent-settings-list/agent-settings-list';
import { AlertSettingsList } from '../alert-settings-list/alert-settings-list';
import { LanguageSettingsList } from '../language-settings-list/language-settings-list';
import { ProjectSettingsList } from '../project-settings-list/project-settings-list';
import { ShortcutList } from '../../../../shared/shortcut-list/shortcut-list';
import { UpcomingSetting } from '../upcoming-setting/upcoming-setting';
import { readIssueBoard, stageIssueBoard } from '../../logic/issue-board-draft';
import { SettingsDraft } from '../../logic/settings-draft';
import { terminalFontOptions } from './settings-dialog-fonts';

export type SettingsSection = 'appearance' | 'editor' | 'terminals' | 'agents' | 'languages' | 'alerts' | 'projects' | 'shortcuts' | 'about';

const SECTIONS: readonly { id: SettingsSection; icon: IconName }[] = [
  { id: 'appearance', icon: 'palette' },
  { id: 'editor', icon: 'code' },
  { id: 'terminals', icon: 'terminal' },
  { id: 'agents', icon: 'bot' },
  { id: 'languages', icon: 'package' },
  { id: 'alerts', icon: 'bell' },
  { id: 'projects', icon: 'folder' },
  { id: 'shortcuts', icon: 'keyboard' },
  { id: 'about', icon: 'info' },
];

const THEMES: readonly Theme[] = ['dark', 'light', 'system'];

const TRAY_ICONS: readonly TrayIcon[] = ['normal', 'logo-white', 'logo-green'];

@Component({
  selector: 'nt-settings-dialog',
  imports: [AgentSettingsList, AlertSettingsList, Button, Dialog, Icon, IssueBoardDialog, LanguageSettingsList, ProjectSettingsList, Select, ShortcutList, UpcomingSetting],
  templateUrl: './settings-dialog.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [SettingsDraft],
})
export class SettingsDialog {
  readonly initialSection = input<SettingsSection>('appearance');
  readonly project = input<string | null>(null);
  readonly closed = output<void>();

  private readonly store = inject(DataStore);
  private readonly themeApplier = inject(ThemeApplier);
  private readonly injector = inject(Injector);
  protected readonly draft = inject(SettingsDraft);

  protected readonly texts = texts;
  protected readonly locale = locale;
  protected readonly localeOptions = LOCALE_OPTIONS.map(({ id, name }) => ({ value: id, label: name }));
  protected readonly sections = SECTIONS;
  protected readonly themes = THEMES;
  protected readonly trayIconOptions = computed(() =>
    TRAY_ICONS.map((id) => ({
      id,
      label: texts().settings.appearance.trayIcons[id],
      image: trayIconImage(id),
    })),
  );
  protected readonly section = linkedSignal(() => this.initialSection());
  protected readonly title = computed(() => texts().settings.sections[this.section()]);
  protected readonly theme = computed(() => this.store.theme());
  protected readonly themeByKeyboard = signal(false);
  protected readonly trayByKeyboard = signal(false);
  protected readonly zoom = computed(() => Math.round(this.store.zoom() * 100));
  protected readonly wheelZoom = computed(() => this.store.wheelZoom());
  protected readonly reduceMotion = computed(() => this.store.reduceMotion());
  protected readonly trayIcon = computed(() => this.store.trayIcon());
  protected readonly fontSizeOptions = FONT_SIZES.map((size) => ({ value: `${size}`, label: `${size} px` }));
  protected readonly tabSizeOptions = computed(() => [
    { value: '', label: texts().settings.editor.defaultTabSize },
    ...TAB_SIZES.map((size) => ({ value: `${size}`, label: `${size}` })),
  ]);
  protected readonly fontSize = computed(() =>
    this.draft.read('editor.fontSize', this.store.editorFontSize()),
  );
  protected readonly asksToRemove = computed(() =>
    this.draft.read('projects.asksToRemove', !this.store.removeProjectUnasked()),
  );
  protected readonly asksToClosePinned = computed(() =>
    this.draft.read('terminal.asksToClosePinned', !this.store.closePinnedUnasked()),
  );
  protected readonly lineWrapping = computed(() =>
    this.draft.read('editor.lineWrapping', this.store.lineWrapping()),
  );
  protected readonly tabSize = computed(() => this.draft.read('editor.tabSize', this.store.tabSize()));
  protected readonly sampleFontSize = computed(
    () => `var(--nt-sys-font-size-${fontSizeKey(this.fontSize())})`,
  );
  protected readonly terminalFont = computed(() =>
    this.draft.read('terminal.font', this.store.terminalFont()),
  );
  protected readonly terminalFontSize = computed(() =>
    this.draft.read('terminal.fontSize', this.store.terminalFontSize()),
  );
  private readonly installedFonts = resource({
    params: () => (this.section() === 'terminals' ? true : undefined),
    loader: () => readMonospaceFonts(),
  });
  protected readonly fontOptions = computed(() =>
    terminalFontOptions(
      this.terminalFont(),
      this.installedFonts.hasValue() ? this.installedFonts.value() : null,
    ),
  );
  protected readonly fontsFailed = computed(() => this.installedFonts.status() === 'error');
  protected readonly terminalSampleFontFamily = computed(
    () => `${JSON.stringify(this.terminalFont())}, var(--nt-sys-font-family-numeric)`,
  );
  protected readonly terminalSampleFontSize = computed(
    () => `var(--nt-sys-font-size-${fontSizeKey(this.terminalFontSize())})`,
  );
  protected readonly saveFailed = linkedSignal({ source: this.section, computation: () => false });
  protected readonly applying = signal(false);
  protected readonly confirming = signal(false);
  protected readonly boardProject = signal<string | null>(null);
  protected readonly name = signal<string | null>('');
  protected readonly version = signal<string | null>('');

  constructor() {
    readAppName().then(
      (name) => this.name.set(name),
      () => this.name.set(null),
    );
    readAppVersion().then(
      (version) => this.version.set(version),
      () => this.version.set(null),
    );
  }

  protected readonly authorUrl = 'https://github.com/maikissh';

  protected openAuthor(event: Event): void {
    event.preventDefault();
    void openWebLink(this.authorUrl).catch(() => undefined);
  }

  protected async chooseWheelZoom(enabled: boolean): Promise<void> {
    this.saveFailed.set(!(await this.store.setWheelZoom(enabled)));
  }

  protected chooseAsksToRemove(asks: boolean): void {
    this.draft.stage('projects.asksToRemove', asks, !this.store.removeProjectUnasked(), () =>
      this.store.setRemoveProjectUnasked(!asks),
    );
  }

  protected chooseAsksToClosePinned(asks: boolean): void {
    this.draft.stage('terminal.asksToClosePinned', asks, !this.store.closePinnedUnasked(), () =>
      this.store.setClosePinnedUnasked(!asks),
    );
  }

  protected async chooseLocale(chosen: string): Promise<void> {
    this.saveFailed.set(!(await this.store.setLocale(chosen as Locale)));
  }

  protected async chooseReduceMotion(enabled: boolean): Promise<void> {
    this.saveFailed.set(!(await this.store.setReduceMotion(enabled)));
  }

  protected async chooseTrayIcon(icon: TrayIcon): Promise<void> {
    this.saveFailed.set(!(await this.store.setTrayIcon(icon)));
  }

  protected chooseFontSize(value: string): void {
    const fontSize = Number(value);
    this.draft.stage('editor.fontSize', fontSize, this.store.editorFontSize(), () =>
      this.store.setEditorSettings({ fontSize }),
    );
  }

  protected chooseLineWrapping(lineWrapping: boolean): void {
    this.draft.stage('editor.lineWrapping', lineWrapping, this.store.lineWrapping(), () =>
      this.store.setEditorSettings({ lineWrapping }),
    );
  }

  protected chooseTabSize(value: string): void {
    const tabSize = value ? Number(value) : null;
    this.draft.stage('editor.tabSize', tabSize, this.store.tabSize(), () =>
      this.store.setEditorSettings({ tabSize }),
    );
  }

  protected chooseTerminalFont(font: string): void {
    this.draft.stage('terminal.font', font, this.store.terminalFont(), () =>
      this.store.setTerminalSettings({ font }),
    );
  }

  protected chooseTerminalFontSize(value: string): void {
    const fontSize = Number(value);
    this.draft.stage('terminal.fontSize', fontSize, this.store.terminalFontSize(), () =>
      this.store.setTerminalSettings({ fontSize }),
    );
  }

  protected boardOf(path: string): IssueBoard | null {
    const stored = findProject(this.store.projects(), path)?.issueBoard ?? null;
    return readIssueBoard(this.draft, path, stored);
  }

  protected chooseIssueBoard(path: string, board: IssueBoard): void {
    stageIssueBoard(this.draft, this.store, path, board);
    this.boardProject.set(null);
  }

  protected async chooseTheme(theme: Theme, from: Element): Promise<void> {
    this.themeApplier.revealFrom(from.closest('label') ?? from);
    this.saveFailed.set(!(await this.store.setTheme(theme)));
  }

  protected async apply(): Promise<boolean> {
    if (this.applying()) {
      return false;
    }
    this.applying.set(true);
    const saved = await this.draft.apply();
    this.applying.set(false);
    this.saveFailed.set(!saved);
    return saved;
  }

  protected async accept(): Promise<void> {
    if (this.draft.blocked()) {
      this.section.set('agents');
    } else if (await this.apply()) {
      this.closed.emit();
    }
  }

  protected requestClose(): void {
    (document.activeElement as HTMLElement | null)?.blur();
    if (this.draft.pending() || this.draft.blocked()) {
      this.confirming.set(true);
    } else {
      this.closed.emit();
    }
  }

  protected discard(): void {
    this.confirming.set(false);
    afterNextRender(() => this.closed.emit(), { injector: this.injector });
  }
}
