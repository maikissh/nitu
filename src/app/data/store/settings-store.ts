import { computed, inject, Injectable } from '@angular/core';

import {
  AgentId,
  AgentSettings,
  AlertSettings,
  LanguageId,
  Locale,
  EditorSettings,
  TerminalSettings,
  Theme,
  TitleBar,
  TrayIcon,
  CustomShortcuts,
} from '../models';
import { chooseAgents, setAgentSettings } from '../settings/agents/agent-settings';
import {
  addLanguages,
  removeLanguages,
  setAskErrorCheck,
  setLanguagesChosen,
} from '../settings/languages/language-settings';
import { alertSettings, setAlertSettings } from '../settings/alerts/alert-settings';
import { editorSettings, setEditorSettings } from '../settings/editor/editor-settings';
import { addOwnWord, checkedLanguages, removeOwnWord } from '../settings/editor/spelling-settings';
import {
  ShortcutChanges,
  currentShortcuts,
  resetShortcuts,
  setShortcuts,
} from '../settings/shortcuts/shortcut-settings';
import { systemFor } from '../values/system/system';
import { setTerminalSettings, terminalSettings } from '../settings/terminals/terminal-settings';
import { UNSTORED_LOCALE, setLocale } from '../settings/appearance/locale';
import { setReduceMotion } from '../settings/appearance/theme/motion';
import { setTheme } from '../settings/appearance/theme/theme';
import { DEFAULT_TITLE_BAR, setTitleBar } from '../settings/appearance/window/title-bar';
import { DEFAULT_TRAY_ICON, setTrayIcon } from '../settings/appearance/window/tray-icon';
import { DEFAULT_ZOOM, ZoomChange, changeZoom, setWheelZoom } from '../settings/appearance/scale/zoom';
import { AGENTS } from '../terminals/agents/agents';
import { removeAgentSetup } from '../terminals/session/terminal-processes';
import { StoreState } from './store-state';

const NO_LANGUAGES: readonly LanguageId[] = [];
const NO_CUSTOM_SHORTCUTS: CustomShortcuts = {};

@Injectable({ providedIn: 'root' })
export class SettingsStore {
  private readonly state = inject(StoreState);
  readonly zoom = computed(() => this.state.data().zoom ?? DEFAULT_ZOOM);
  readonly wheelZoom = computed(() => this.state.data().wheelZoom ?? false);
  readonly reduceMotion = computed(() => this.state.data().reduceMotion ?? false);
  readonly titleBar = computed(() => this.state.data().titleBar ?? DEFAULT_TITLE_BAR);
  readonly trayIcon = computed(() => this.state.data().trayIcon ?? DEFAULT_TRAY_ICON);
  readonly locale = computed(() => this.state.data().locale ?? UNSTORED_LOCALE);
  readonly editorFontSize = computed(() => editorSettings(this.state.data()).fontSize);
  readonly lineWrapping = computed(() => editorSettings(this.state.data()).lineWrapping);
  readonly tabSize = computed(() => editorSettings(this.state.data()).tabSize);
  readonly spellCheck = computed(() => editorSettings(this.state.data()).spellCheck);
  readonly spellingLanguage = computed(
    () => editorSettings(this.state.data()).spellingLanguage ?? this.locale(),
  );
  readonly spellingLanguages = computed(() => checkedLanguages(this.spellingLanguage()));
  readonly ownWords = computed(() => editorSettings(this.state.data()).ownWords);
  readonly terminalFont = computed(() => terminalSettings(this.state.data()).font);
  readonly terminalFontSize = computed(() => terminalSettings(this.state.data()).fontSize);
  readonly agentSettings = computed(() => this.state.data().agents ?? {});
  readonly agentsChosen = computed(
    () =>
      this.state.data().agentsChosen === true ||
      Object.values(this.agentSettings()).some((settings) => settings.hidden),
  );
  readonly languages = computed(() => this.state.data().languages ?? NO_LANGUAGES);
  readonly languagesChosen = computed(() => this.state.data().languagesChosen === true);
  readonly askErrorCheck = computed(() => this.state.data().askErrorCheck === true);
  readonly alerts = computed(() => alertSettings(this.state.data()));
  readonly theme = computed(() => this.state.data().theme);
  private readonly system = systemFor(navigator.userAgent);
  readonly customShortcuts = computed(() => this.state.data().shortcuts ?? NO_CUSTOM_SHORTCUTS);
  readonly shortcuts = computed(() => currentShortcuts(this.customShortcuts(), this.system));

  setTheme(theme: Theme): Promise<boolean> {
    return this.state.commit((data) => setTheme(data, theme));
  }

  changeZoom(change: ZoomChange): Promise<boolean> {
    return this.state.commit((data) => changeZoom(data, change));
  }

  setWheelZoom(wheelZoom: boolean): Promise<boolean> {
    return this.state.commit((data) => setWheelZoom(data, wheelZoom));
  }

  setReduceMotion(reduceMotion: boolean): Promise<boolean> {
    return this.state.commit((data) => setReduceMotion(data, reduceMotion));
  }

  setTitleBar(titleBar: TitleBar): Promise<boolean> {
    return this.state.commit((data) => setTitleBar(data, titleBar));
  }

  setTrayIcon(trayIcon: TrayIcon): Promise<boolean> {
    return this.state.commit((data) => setTrayIcon(data, trayIcon));
  }

  setLocale(locale: Locale): Promise<boolean> {
    return this.state.commit((data) => setLocale(data, locale));
  }

  setEditorSettings(changes: Partial<EditorSettings>): Promise<boolean> {
    return this.state.commit((data) => setEditorSettings(data, changes));
  }

  addOwnWord(word: string): Promise<boolean> {
    return this.state.commit((data) => addOwnWord(data, word));
  }

  removeOwnWord(word: string): Promise<boolean> {
    return this.state.commit((data) => removeOwnWord(data, word));
  }

  setTerminalSettings(changes: Partial<TerminalSettings>): Promise<boolean> {
    return this.state.commit((data) => setTerminalSettings(data, changes));
  }

  setAskErrorCheck(askErrorCheck: boolean): Promise<boolean> {
    return this.state.commit((data) => setAskErrorCheck(data, askErrorCheck));
  }

  addLanguages(languages: readonly LanguageId[]): Promise<boolean> {
    return this.state.commit((data) => addLanguages(data, languages));
  }

  removeLanguages(languages: readonly LanguageId[]): Promise<boolean> {
    return this.state.commit((data) => removeLanguages(data, languages));
  }

  setLanguagesChosen(): Promise<boolean> {
    return this.state.commit(setLanguagesChosen);
  }

  setAgentSettings(agent: AgentId, settings: AgentSettings): Promise<boolean> {
    if (settings.hidden) {
      dropAgentSetup(agent);
    }
    return this.state.commit((data) => setAgentSettings(data, agent, settings));
  }

  chooseAgents(shown: readonly AgentId[]): Promise<boolean> {
    AGENTS.filter(({ id }) => !shown.includes(id)).forEach(({ id }) => dropAgentSetup(id));
    return this.state.commit((data) => chooseAgents(data, shown));
  }

  setShortcuts(changes: ShortcutChanges): Promise<boolean> {
    return this.state.commit((data) => setShortcuts(data, changes, this.system));
  }

  resetShortcuts(): Promise<boolean> {
    return this.state.commit(resetShortcuts);
  }

  setAlerts(changes: Partial<AlertSettings>): Promise<boolean> {
    return this.state.commit((data) => setAlertSettings(data, changes));
  }
}

function dropAgentSetup(agent: AgentId): void {
  void removeAgentSetup(agent).catch(() => undefined);
}
