import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  effect,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  resource,
  signal,
  viewChild,
} from '@angular/core';

import { DataStore } from '../../../../data/data-store';
import { ProjectsStore } from '../../../../data/store/projects-store';
import { SettingsStore } from '../../../../data/store/settings-store';
import { TabsStore } from '../../../../data/store/tabs-store';
import {
  TITLE_BARS,
  needsRestartForTitleBar,
  parseTitleBar,
} from '../../../../data/settings/appearance/window/title-bar';
import { isWindowDecorated, restartApp } from '../../../../data/settings/appearance/window/window-frame';
import { systemFor } from '../../../../data/values/system/system';
import { IssueBoard, Locale, SpellingLanguage, Theme, TrayIcon } from '../../../../data/models';
import { originalProject } from '../../../../data/projects/worktrees/original-project';
import { trayIconImage } from '../../../../data/settings/appearance/window/tray-icon';
import { TAB_SIZES } from '../../../../data/settings/editor/editor-settings';
import { FONT_SIZES, fontSizeKey } from '../../../../data/settings/appearance/scale/font-sizes';
import { readMonospaceFonts } from '../../../../data/settings/terminals/installed-fonts';
import { Button } from '../../../../shared/button/button';
import { Dialog } from '../../../../shared/dialog/dialog';
import { Icon, IconName } from '../../../../shared/icon/icon';
import { Select } from '../../../../shared/select/select';
import { ThemeApplier } from '../../../../shared/theme/theme-applier';
import { LOCALE_OPTIONS, locale, texts } from '../../../../texts/texts';
import { IssueBoardDialog } from '../../../issues/components/issue-board-dialog/issue-board-dialog';
import { AboutSettings } from '../about-settings/about-settings';
import { LicenseDialog } from '../license-dialog/license-dialog';
import { AgentSettingsList } from '../agent-settings-list/agent-settings-list';
import { AlertSettingsList } from '../alert-settings-list/alert-settings-list';
import { LanguageSettingsList } from '../language-settings-list/language-settings-list';
import { ProjectSettingsList } from '../project-settings-list/project-settings-list';
import { ShortcutSettingsList } from '../shortcut-settings-list/shortcut-settings-list';
import { readIssueBoard, stageIssueBoard } from '../../logic/issue-board-draft';
import { UpdateState } from '../../logic/update-state';
import { SettingsDraft } from '../../logic/settings-draft';
import { terminalFontOptions } from './settings-dialog-fonts';

export type SettingsSection = 'appearance' | 'editor' | 'terminals' | 'agents' | 'languages' | 'alerts' | 'projects' | 'shortcuts' | 'about';

const SECTIONS: readonly { id: SettingsSection; icon: IconName }[] = [
  { id: 'appearance', icon: 'section-appearance' },
  { id: 'editor', icon: 'section-editor' },
  { id: 'terminals', icon: 'section-terminals' },
  { id: 'agents', icon: 'section-agents' },
  { id: 'languages', icon: 'section-languages' },
  { id: 'alerts', icon: 'section-alerts' },
  { id: 'projects', icon: 'section-projects' },
  { id: 'shortcuts', icon: 'section-shortcuts' },
  { id: 'about', icon: 'section-about' },
];

const THEMES: readonly Theme[] = ['dark', 'light', 'system'];

const TRAY_ICONS: readonly TrayIcon[] = ['normal', 'logo-white', 'logo-green'];

const SPELLING_LANGUAGES: readonly SpellingLanguage[] = ['es', 'en', 'both'];

@Component({
  selector: 'nt-settings-dialog',
  imports: [AboutSettings, LicenseDialog, AgentSettingsList, AlertSettingsList, Button, Dialog, Icon, IssueBoardDialog, LanguageSettingsList, ProjectSettingsList, Select, ShortcutSettingsList],
  templateUrl: './settings-dialog.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [SettingsDraft],
})
export class SettingsDialog {
  readonly initialSection = input<SettingsSection>('appearance');
  readonly project = input<string | null>(null);
  readonly closed = output<void>();

  private readonly settingsStore = inject(SettingsStore);
  private readonly projectsStore = inject(ProjectsStore);
  private readonly tabsStore = inject(TabsStore);
  private readonly store = inject(DataStore);
  private readonly themeApplier = inject(ThemeApplier);
  private readonly injector = inject(Injector);
  private destroyed = false;
  protected readonly draft = inject(SettingsDraft);
  private readonly acceptButton = viewChild('acceptance', { read: ElementRef<HTMLButtonElement> });
  private focusBeforeClosing: HTMLElement | null = null;

  constructor() {
    if (this.choosesTitleBar) {
      void isWindowDecorated()
        .then((decorated) => this.decorated.set(decorated))
        .catch(() => undefined);
    }
    const updates = inject(UpdateState);
    const untrack = updates.trackSettings();
    const earlierRequests = updates.checkRequests();
    effect(() => {
      if (updates.checkRequests() > earlierRequests) {
        this.section.set('about');
      }
    });
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      untrack();
    });
  }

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
  protected readonly theme = computed(() => this.settingsStore.theme());
  protected readonly themeByKeyboard = signal(false);
  protected readonly trayByKeyboard = signal(false);
  protected readonly wheelZoom = computed(() => this.settingsStore.wheelZoom());
  protected readonly reduceMotion = computed(() => this.settingsStore.reduceMotion());
  protected readonly trayIcon = computed(() => this.settingsStore.trayIcon());
  protected readonly choosesTitleBar = systemFor(navigator.userAgent) === 'linux';
  protected readonly titleBar = computed(() => this.settingsStore.titleBar());
  private readonly decorated = signal<boolean | null>(null);
  protected readonly needsRestart = computed(() =>
    needsRestartForTitleBar(this.titleBar(), this.decorated()),
  );
  protected readonly hasOpenTerminals = inject(UpdateState).hasOpenTerminals;
  protected readonly restarting = signal(false);
  protected readonly titleBarOptions = computed(() =>
    TITLE_BARS.map((value) => ({ value, label: texts().settings.appearance.titleBars[value] })),
  );
  protected readonly fontSizeOptions = FONT_SIZES.map((size) => ({ value: `${size}`, label: `${size} px` }));
  protected readonly tabSizeOptions = computed(() => [
    { value: '', label: texts().settings.editor.defaultTabSize },
    ...TAB_SIZES.map((size) => ({ value: `${size}`, label: `${size}` })),
  ]);
  protected readonly fontSize = computed(() =>
    this.draft.read('editor.fontSize', this.settingsStore.editorFontSize()),
  );
  protected readonly asksToRemove = computed(() =>
    this.draft.read('projects.asksToRemove', !this.projectsStore.removeProjectUnasked()),
  );
  protected readonly asksWithoutGit = computed(() =>
    this.draft.read('projects.asksWithoutGit', !this.projectsStore.openWithoutGitUnasked()),
  );
  protected readonly asksToClosePinned = computed(() =>
    this.draft.read('terminal.asksToClosePinned', !this.tabsStore.closePinnedUnasked()),
  );
  protected readonly lineWrapping = computed(() =>
    this.draft.read('editor.lineWrapping', this.settingsStore.lineWrapping()),
  );
  protected readonly tabSize = computed(() => this.draft.read('editor.tabSize', this.settingsStore.tabSize()));
  protected readonly spellCheck = computed(() =>
    this.draft.read('editor.spellCheck', this.settingsStore.spellCheck()),
  );
  protected readonly spellingLanguage = computed(() =>
    this.draft.read('editor.spellingLanguage', this.settingsStore.spellingLanguage()),
  );
  protected readonly spellingLanguageOptions = computed(() =>
    SPELLING_LANGUAGES.map((value) => ({ value, label: texts().settings.editor.spellingLanguages[value] })),
  );
  protected readonly sampleFontSize = computed(
    () => `var(--nt-sys-font-size-${fontSizeKey(this.fontSize())})`,
  );
  protected readonly terminalFont = computed(() =>
    this.draft.read('terminal.font', this.settingsStore.terminalFont()),
  );
  protected readonly terminalFontSize = computed(() =>
    this.draft.read('terminal.fontSize', this.settingsStore.terminalFontSize()),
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
  protected readonly showingLicense = signal(false);
  protected readonly showsActions = computed(
    () =>
      (this.section() !== 'appearance' && this.section() !== 'about') ||
      this.draft.pending() ||
      this.draft.blocked(),
  );
  protected readonly boardProject = signal<string | null>(null);

  protected async chooseTitleBar(value: string): Promise<void> {
    this.saveFailed.set(!(await this.settingsStore.setTitleBar(parseTitleBar(value))));
  }

  protected async restart(): Promise<void> {
    this.restarting.set(true);
    try {
      await this.store.saveBeforeClosing();
      await restartApp();
    } catch {
      this.restarting.set(false);
    }
  }

  protected async chooseWheelZoom(enabled: boolean): Promise<void> {
    this.saveFailed.set(!(await this.settingsStore.setWheelZoom(enabled)));
  }

  protected chooseAsksToRemove(asks: boolean): void {
    this.draft.stage('projects.asksToRemove', asks, !this.projectsStore.removeProjectUnasked(), () =>
      this.projectsStore.setRemoveProjectUnasked(!asks),
    );
  }

  protected chooseAsksWithoutGit(asks: boolean): void {
    this.draft.stage('projects.asksWithoutGit', asks, !this.projectsStore.openWithoutGitUnasked(), () =>
      this.projectsStore.setOpenWithoutGitUnasked(!asks),
    );
  }

  protected chooseAsksToClosePinned(asks: boolean): void {
    this.draft.stage('terminal.asksToClosePinned', asks, !this.tabsStore.closePinnedUnasked(), () =>
      this.tabsStore.setClosePinnedUnasked(!asks),
    );
  }

  protected async chooseLocale(chosen: string): Promise<void> {
    this.saveFailed.set(!(await this.settingsStore.setLocale(chosen as Locale)));
  }

  protected async chooseReduceMotion(enabled: boolean): Promise<void> {
    this.saveFailed.set(!(await this.settingsStore.setReduceMotion(enabled)));
  }

  protected async chooseTrayIcon(icon: TrayIcon): Promise<void> {
    this.saveFailed.set(!(await this.settingsStore.setTrayIcon(icon)));
  }

  protected chooseFontSize(value: string): void {
    const fontSize = Number(value);
    this.draft.stage('editor.fontSize', fontSize, this.settingsStore.editorFontSize(), () =>
      this.settingsStore.setEditorSettings({ fontSize }),
    );
  }

  protected chooseLineWrapping(lineWrapping: boolean): void {
    this.draft.stage('editor.lineWrapping', lineWrapping, this.settingsStore.lineWrapping(), () =>
      this.settingsStore.setEditorSettings({ lineWrapping }),
    );
  }

  protected chooseTabSize(value: string): void {
    const tabSize = value ? Number(value) : null;
    this.draft.stage('editor.tabSize', tabSize, this.settingsStore.tabSize(), () =>
      this.settingsStore.setEditorSettings({ tabSize }),
    );
  }

  protected chooseSpellCheck(spellCheck: boolean): void {
    this.draft.stage('editor.spellCheck', spellCheck, this.settingsStore.spellCheck(), () =>
      this.settingsStore.setEditorSettings({ spellCheck }),
    );
  }

  protected chooseSpellingLanguage(value: string): void {
    const spellingLanguage = value as SpellingLanguage;
    this.draft.stage('editor.spellingLanguage', spellingLanguage, this.settingsStore.spellingLanguage(), () =>
      this.settingsStore.setEditorSettings({ spellingLanguage }),
    );
  }

  protected chooseTerminalFont(font: string): void {
    this.draft.stage('terminal.font', font, this.settingsStore.terminalFont(), () =>
      this.settingsStore.setTerminalSettings({ font }),
    );
  }

  protected chooseTerminalFontSize(value: string): void {
    const fontSize = Number(value);
    this.draft.stage('terminal.fontSize', fontSize, this.settingsStore.terminalFontSize(), () =>
      this.settingsStore.setTerminalSettings({ fontSize }),
    );
  }

  protected boardOf(path: string): IssueBoard | null {
    const stored = originalProject(this.projectsStore.projects(), path)?.issueBoard ?? null;
    return readIssueBoard(this.draft, path, stored);
  }

  protected chooseIssueBoard(path: string, board: IssueBoard): void {
    stageIssueBoard(this.draft, this.projectsStore, path, board);
    this.boardProject.set(null);
  }

  protected async chooseTheme(theme: Theme, from: Element): Promise<void> {
    this.themeApplier.revealFrom(from.closest('label') ?? from);
    this.saveFailed.set(!(await this.settingsStore.setTheme(theme)));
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

  protected async applyAndStay(): Promise<void> {
    await this.apply();
    if (!this.destroyed) {
      afterNextRender(() => this.recoverFocus(), { injector: this.injector });
    }
  }

  protected async accept(): Promise<void> {
    if (this.draft.blocked()) {
      this.section.set('agents');
    } else if (await this.apply()) {
      this.closed.emit();
    }
  }

  protected requestClose(): void {
    this.focusBeforeClosing = document.activeElement as HTMLElement | null;
    this.focusBeforeClosing?.blur();
    if (this.draft.pending() || this.draft.blocked()) {
      this.confirming.set(true);
    } else {
      this.closed.emit();
    }
  }

  protected keepEditing(): void {
    this.confirming.set(false);
    afterNextRender(
      () => {
        this.focusBeforeClosing?.focus();
        this.recoverFocus();
      },
      { injector: this.injector },
    );
  }

  private recoverFocus(): void {
    const focused = document.activeElement;
    if (!focused || focused === document.body || focused.matches(':disabled')) {
      this.acceptButton()?.nativeElement.focus();
    }
  }

  protected discard(): void {
    this.confirming.set(false);
    afterNextRender(() => this.closed.emit(), { injector: this.injector });
  }
}
