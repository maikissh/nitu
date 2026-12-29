import { computed } from '@angular/core';

import {
  AgentId,
  AgentSettings,
  AlertSettings,
  LanguageId,
  Locale,
  EditorSettings,
  TerminalSettings,
  Theme,
  TrayIcon,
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
import { setTerminalSettings, terminalSettings } from '../settings/terminals/terminal-settings';
import { UNSTORED_LOCALE, setLocale } from '../settings/appearance/locale';
import { setReduceMotion } from '../settings/appearance/motion';
import { setTheme } from '../settings/appearance/theme';
import { DEFAULT_TRAY_ICON, setTrayIcon } from '../settings/appearance/tray-icon';
import { DEFAULT_ZOOM, ZoomChange, changeZoom, setWheelZoom } from '../settings/appearance/zoom';
import { AGENTS } from '../terminals/agents/agents';
import { removeAgentSetup } from '../terminals/session/terminal-processes';
import { StoreBase } from './store-base';

const NO_LANGUAGES: readonly LanguageId[] = [];

export abstract class SettingsStore extends StoreBase {
  readonly zoom = computed(() => this.dataState().zoom ?? DEFAULT_ZOOM);
  readonly wheelZoom = computed(() => this.dataState().wheelZoom ?? false);
  readonly reduceMotion = computed(() => this.dataState().reduceMotion ?? false);
  readonly trayIcon = computed(() => this.dataState().trayIcon ?? DEFAULT_TRAY_ICON);
  readonly locale = computed(() => this.dataState().locale ?? UNSTORED_LOCALE);
  readonly editorFontSize = computed(() => editorSettings(this.dataState()).fontSize);
  readonly lineWrapping = computed(() => editorSettings(this.dataState()).lineWrapping);
  readonly tabSize = computed(() => editorSettings(this.dataState()).tabSize);
  readonly terminalFont = computed(() => terminalSettings(this.dataState()).font);
  readonly terminalFontSize = computed(() => terminalSettings(this.dataState()).fontSize);
  readonly agentSettings = computed(() => this.dataState().agents ?? {});
  readonly agentsChosen = computed(
    () =>
      this.dataState().agentsChosen === true ||
      Object.values(this.agentSettings()).some((settings) => settings.hidden),
  );
  readonly languages = computed(() => this.dataState().languages ?? NO_LANGUAGES);
  readonly languagesChosen = computed(() => this.dataState().languagesChosen === true);
  readonly askErrorCheck = computed(() => this.dataState().askErrorCheck === true);
  readonly alerts = computed(() => alertSettings(this.dataState()));
  readonly theme = computed(() => this.dataState().theme);

  setTheme(theme: Theme): Promise<boolean> {
    return this.commit((data) => setTheme(data, theme));
  }

  changeZoom(change: ZoomChange): Promise<boolean> {
    return this.commit((data) => changeZoom(data, change));
  }

  setWheelZoom(wheelZoom: boolean): Promise<boolean> {
    return this.commit((data) => setWheelZoom(data, wheelZoom));
  }

  setReduceMotion(reduceMotion: boolean): Promise<boolean> {
    return this.commit((data) => setReduceMotion(data, reduceMotion));
  }

  setTrayIcon(trayIcon: TrayIcon): Promise<boolean> {
    return this.commit((data) => setTrayIcon(data, trayIcon));
  }

  setLocale(locale: Locale): Promise<boolean> {
    return this.commit((data) => setLocale(data, locale));
  }

  setEditorSettings(changes: Partial<EditorSettings>): Promise<boolean> {
    return this.commit((data) => setEditorSettings(data, changes));
  }

  setTerminalSettings(changes: Partial<TerminalSettings>): Promise<boolean> {
    return this.commit((data) => setTerminalSettings(data, changes));
  }

  setAskErrorCheck(askErrorCheck: boolean): Promise<boolean> {
    return this.commit((data) => setAskErrorCheck(data, askErrorCheck));
  }

  addLanguages(languages: readonly LanguageId[]): Promise<boolean> {
    return this.commit((data) => addLanguages(data, languages));
  }

  removeLanguages(languages: readonly LanguageId[]): Promise<boolean> {
    return this.commit((data) => removeLanguages(data, languages));
  }

  setLanguagesChosen(): Promise<boolean> {
    return this.commit(setLanguagesChosen);
  }

  setAgentSettings(agent: AgentId, settings: AgentSettings): Promise<boolean> {
    if (settings.hidden) {
      dropAgentSetup(agent);
    }
    return this.commit((data) => setAgentSettings(data, agent, settings));
  }

  chooseAgents(shown: readonly AgentId[]): Promise<boolean> {
    AGENTS.filter(({ id }) => !shown.includes(id)).forEach(({ id }) => dropAgentSetup(id));
    return this.commit((data) => chooseAgents(data, shown));
  }

  setAlerts(changes: Partial<AlertSettings>): Promise<boolean> {
    return this.commit((data) => setAlertSettings(data, changes));
  }
}

function dropAgentSetup(agent: AgentId): void {
  void removeAgentSetup(agent).catch(() => undefined);
}
