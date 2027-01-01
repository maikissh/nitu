import { cleanIssueBoard, setIssueBoard } from '../issues/issue-board';
import { setProjectName } from '../projects/list/project-name';
import {
  AgentSettings,
  AppData,
  PanelWidths,
  Project,
  QuickCommand,
  StoredAlertSettings,
  System,
  TabAgent,
} from '../models';
import { DEFAULT_PANEL_WIDTH, isPanelWidth } from '../projects/workspace/panel-widths';
import {
  addProject,
  findProject,
  replaceProject,
  setExpandedFolders,
  setProjectCollapsed,
} from '../projects/list/projects';
import { joinWorktree } from '../projects/worktrees/worktrees';
import {
  activateTab,
  diffTab,
  openDiffTab,
  openTab,
  openTerminalTab,
  renameTerminalTab,
  setTabPinned,
  tabKey,
  useAgentTab,
} from '../projects/workspace/tabs';
import { parseZones } from '../projects/workspace/zones';
import { setErrorCheck } from '../projects/list/error-check';
import { isLanguageId } from '../settings/languages/languages';
import {
  isProjectColor,
  isProjectIcon,
  setProjectAppearance,
} from '../projects/list/project-appearance';
import { isAlertVolume, DEFAULT_ALERT_SETTINGS } from '../settings/alerts/alert-settings';
import { isSpellingLanguage, isTabSize } from '../settings/editor/editor-settings';
import { cleanOwnWords } from '../settings/editor/spelling-settings';
import { cleanCustomShortcuts } from '../settings/shortcuts/shortcut-settings';
import { systemFor } from '../values/system/system';
import { DEFAULT_FONT_SIZE, isFontSize } from '../settings/appearance/scale/font-sizes';
import { DEFAULT_TERMINAL_FONT, isFontName } from '../settings/terminals/terminal-settings';
import { UNSTORED_LOCALE, parseLocale } from '../settings/appearance/locale';
import { isTheme } from '../settings/appearance/theme/theme';
import { DEFAULT_TITLE_BAR, parseTitleBar } from '../settings/appearance/window/title-bar';
import { DEFAULT_TRAY_ICON, parseTrayIcon } from '../settings/appearance/window/tray-icon';
import { isZoom } from '../settings/appearance/scale/zoom';
import { parseAgentArguments } from '../terminals/agents/agent-arguments';
import { AGENTS, findAgent } from '../terminals/agents/agents';
import { isConversationId } from '../terminals/agents/conversations/conversation-ids';
import { isAlertSoundChoice } from '../terminals/alerts/alert-sounds';
import { parseClaudeUsage } from '../terminals/agents/claude-usage';
import { saveQuickCommand } from '../terminals/session/quick-commands';
import { DATA_VERSION, createInitialData } from './initial-data';

export function parseStoredData(
  stored: unknown,
  system: System = systemFor(navigator.userAgent),
): AppData | null {
  if (!isRecord(stored) || stored['version'] !== DATA_VERSION) {
    return null;
  }
  const theme = stored['theme'];
  const initial = createInitialData();
  const listed = parseProjects(stored['projects'], {
    ...initial,
    theme: isTheme(theme) ? theme : initial.theme,
    panelWidths: parsePanelWidths(stored['panelWidths']),
  });
  const data = parseWorktrees(listed, stored['projects']);
  const storedHidden = stored['hiddenPanels'];
  const hidden = (['projects', 'files'] as const).filter(
    (side) => Array.isArray(storedHidden) && storedHidden.includes(side),
  );
  const panels = hidden.length ? { hiddenPanels: hidden } : {};
  const zoom = isZoom(stored['zoom']) ? { zoom: stored['zoom'] } : {};
  const wheel = stored['wheelZoom'] === true ? { wheelZoom: true } : {};
  const motion = stored['reduceMotion'] === true ? { reduceMotion: true } : {};
  const trayIcon = parseTrayIcon(stored['trayIcon']);
  const tray = trayIcon !== DEFAULT_TRAY_ICON ? { trayIcon } : {};
  const titleBar = parseTitleBar(stored['titleBar']);
  const bar = titleBar !== DEFAULT_TITLE_BAR ? { titleBar } : {};
  const locale = parseLocale(stored['locale']);
  const language = locale !== UNSTORED_LOCALE ? { locale } : {};
  const editor = parseEditorSettings(stored['editor']);
  const terminal = parseTerminalSettings(stored['terminal']);
  const agents = parseAgentSettings(stored['agents']);
  const alerts = parseAlertSettings(stored['alerts']);
  const shortcuts = parseShortcuts(stored['shortcuts'], system);
  const chosen = stored['agentsChosen'] === true ? { agentsChosen: true } : {};
  const languages = parseLanguages(stored['languages']);
  const welcomed = stored['languagesChosen'] === true ? { languagesChosen: true } : {};
  const asking = stored['askErrorCheck'] === true ? { askErrorCheck: true } : {};
  const unasked = stored['removeProjectUnasked'] === true ? { removeProjectUnasked: true } : {};
  const withoutGit = stored['openWithoutGitUnasked'] === true ? { openWithoutGitUnasked: true } : {};
  const pinned = stored['closePinnedUnasked'] === true ? { closePinnedUnasked: true } : {};
  const reading = parseClaudeUsage(stored['claudeUsage']);
  const usage = reading ? { claudeUsage: reading } : {};
  const remaining = stored['usageRemaining'] === true ? { usageRemaining: true } : {};
  const fresh = parseNewFiles(stored['newFiles']);
  const inCode = parseCodeFiles(stored['codeFiles']);
  const last = stored['lastQuickCommand'];
  const used = typeof last === 'string' ? { lastQuickCommand: last } : {};
  const read = { ...data, ...panels, ...zoom, ...wheel, ...motion, ...tray, ...bar, ...language, ...editor, ...terminal, ...agents, ...chosen, ...languages, ...welcomed, ...asking, ...unasked, ...withoutGit, ...pinned, ...alerts, ...shortcuts, ...usage, ...remaining, ...fresh, ...inCode, ...used, activeProject: parseActiveProject(stored['activeProject'], data.projects) };
  return parseQuickCommands(read, stored['quickCommands']);
}

export function isEveryTabRead(stored: unknown, data: AppData): boolean {
  const projects = isRecord(stored) ? stored['projects'] : null;
  return (
    Array.isArray(projects) &&
    projects.length === data.projects.length &&
    projects.every((project, index) => {
      const tabs = isRecord(project) ? project['tabs'] : null;
      return Array.isArray(tabs) && tabs.length === data.projects[index].tabs.length;
    })
  );
}

function parseLanguages(stored: unknown): Pick<AppData, 'languages'> {
  const languages = Array.isArray(stored) ? [...new Set(stored.filter(isLanguageId))] : [];
  return languages.length ? { languages } : {};
}

function parseNewFiles(stored: unknown): Pick<AppData, 'newFiles'> {
  const paths = Array.isArray(stored) ? stored.filter((path) => typeof path === 'string') : [];
  return paths.length ? { newFiles: paths } : {};
}

function parseCodeFiles(stored: unknown): Pick<AppData, 'codeFiles'> {
  const paths = Array.isArray(stored) ? stored.filter((path) => typeof path === 'string') : [];
  return paths.length ? { codeFiles: paths } : {};
}

function parseQuickCommands(data: AppData, stored: unknown): AppData {
  return (Array.isArray(stored) ? stored : []).reduce<AppData>((result, command) => {
    const read = parseQuickCommand(command);
    return (read && saveQuickCommand(result, read)) ?? result;
  }, data);
}

function parseQuickCommand(stored: unknown): QuickCommand | null {
  if (!isRecord(stored)) {
    return null;
  }
  const { id, label, command, enter, project } = stored;
  if (typeof id !== 'string' || typeof label !== 'string' || typeof command !== 'string') {
    return null;
  }
  return {
    id,
    label,
    command,
    enter: enter !== false,
    project: typeof project === 'string' ? project : null,
  };
}

function parseAgentSettings(stored: unknown): Pick<AppData, 'agents'> {
  const entries = AGENTS.flatMap(({ id }) => {
    const agent = isRecord(stored) ? stored[id] : null;
    if (!isRecord(agent)) {
      return [];
    }
    const { hidden, args } = agent;
    const settings: AgentSettings = {
      ...(hidden === true ? { hidden } : {}),
      ...(typeof args === 'string' && args && 'args' in parseAgentArguments(id, args) ? { args } : {}),
    };
    return Object.keys(settings).length ? [[id, settings] as const] : [];
  });
  return entries.length ? { agents: Object.fromEntries(entries) } : {};
}

function parseAlertSettings(stored: unknown): Pick<AppData, 'alerts'> {
  const {
    sound,
    notification,
    volume,
    sameSound,
    doneSound,
    askingSound,
    doneNotification,
    askingNotification,
  } = isRecord(stored) ? stored : {};
  const alerts: StoredAlertSettings = {
    ...(sound === false ? { sound } : {}),
    ...(notification === false ? { notification } : {}),
    ...(isAlertVolume(volume) && volume !== DEFAULT_ALERT_SETTINGS.volume ? { volume } : {}),
    ...(sameSound === true ? { sameSound } : {}),
    ...(isAlertSoundChoice(doneSound) && doneSound !== DEFAULT_ALERT_SETTINGS.doneSound
      ? { doneSound }
      : {}),
    ...(isAlertSoundChoice(askingSound) && askingSound !== DEFAULT_ALERT_SETTINGS.askingSound
      ? { askingSound }
      : {}),
    ...(doneNotification === false ? { doneNotification } : {}),
    ...(askingNotification === false ? { askingNotification } : {}),
  };
  return Object.keys(alerts).length ? { alerts } : {};
}

function parseShortcuts(stored: unknown, system: System): Pick<AppData, 'shortcuts'> {
  const shortcuts = cleanCustomShortcuts(stored, system);
  return Object.keys(shortcuts).length ? { shortcuts } : {};
}

function parseEditorSettings(stored: unknown): Pick<AppData, 'editor'> {
  const { fontSize, lineWrapping, tabSize, spellCheck, spellingLanguage, ownWords } = isRecord(stored)
    ? stored
    : {};
  const words = cleanOwnWords(ownWords);
  const editor = {
    ...(isFontSize(fontSize) && fontSize !== DEFAULT_FONT_SIZE ? { fontSize } : {}),
    ...(lineWrapping === false ? { lineWrapping } : {}),
    ...(isTabSize(tabSize) ? { tabSize } : {}),
    ...(spellCheck === false ? { spellCheck } : {}),
    ...(isSpellingLanguage(spellingLanguage) ? { spellingLanguage } : {}),
    ...(words.length ? { ownWords: words } : {}),
  };
  return Object.keys(editor).length ? { editor } : {};
}

function parseTerminalSettings(stored: unknown): Pick<AppData, 'terminal'> {
  const { font, fontSize } = isRecord(stored) ? stored : {};
  const terminal = {
    ...(isFontName(font) && font !== DEFAULT_TERMINAL_FONT ? { font } : {}),
    ...(isFontSize(fontSize) && fontSize !== DEFAULT_FONT_SIZE ? { fontSize } : {}),
  };
  return Object.keys(terminal).length ? { terminal } : {};
}

function parsePanelWidths(stored: unknown): PanelWidths {
  const widths = isRecord(stored) ? stored : {};
  const parse = (width: unknown) => (isPanelWidth(width) ? width : DEFAULT_PANEL_WIDTH);
  return { projects: parse(widths['projects']), files: parse(widths['files']) };
}

function parseProjects(stored: unknown, initial: AppData): AppData {
  return (Array.isArray(stored) ? stored : []).reduce<AppData>(parseProject, initial);
}

function parseWorktrees(data: AppData, stored: unknown): AppData {
  return (Array.isArray(stored) ? stored : []).filter(isRecord).reduce<AppData>((result, project) => {
    const { path, worktreeOf } = project;
    return typeof path === 'string' && typeof worktreeOf === 'string'
      ? (joinWorktree(result, worktreeOf, path) ?? result)
      : result;
  }, data);
}

function parseProject(data: AppData, stored: unknown): AppData {
  if (!isRecord(stored)) {
    return data;
  }
  const { path, collapsed, expanded } = stored;
  if (typeof path !== 'string' || findProject(data.projects, path)) {
    return data;
  }
  const added = addProject(data, path);
  if (!added) {
    return data;
  }
  const shown = collapsed === true ? (setProjectCollapsed(added, path, true) ?? added) : added;
  const folders = Array.isArray(expanded) ? expanded.filter((folder) => typeof folder === 'string') : [];
  const opened = folders.length ? (setExpandedFolders(shown, path, folders) ?? shown) : shown;
  const { name } = stored;
  const named = typeof name === 'string' ? (setProjectName(opened, path, name) ?? opened) : opened;
  const dressed = parseAppearance(named, path, stored);
  const { checkErrors } = stored;
  const asked =
    typeof checkErrors === 'boolean' ? (setErrorCheck(dressed, path, checkErrors) ?? dressed) : dressed;
  const board = cleanIssueBoard(stored['issueBoard']);
  const boarded = board ? (setIssueBoard(asked, path, board) ?? asked) : asked;
  return parseRecentAgents(parseTabs(boarded, path, stored), path, stored['recentAgents']);
}

function parseAppearance(data: AppData, project: string, { color, icon }: Record<string, unknown>): AppData {
  const appearance = {
    ...(isProjectColor(color) ? { color } : {}),
    ...(isProjectIcon(icon) ? { icon } : {}),
  };
  return setProjectAppearance(data, project, appearance) ?? data;
}

function parseRecentAgents(data: AppData, project: string, stored: unknown): AppData {
  return (Array.isArray(stored) ? stored : [])
    .filter((id) => typeof id === 'string')
    .reduceRight<AppData>((result, id) => useAgentTab(result, project, id) ?? result, data);
}

function parseTabAgent(stored: Record<string, unknown>): TabAgent | null {
  const { agent, conversation, hasMessages, title } = stored;
  const known = findAgent(agent);
  const saved = isConversationId(conversation);
  if (!known || (!saved && (conversation !== undefined || known.launch?.newConversation))) {
    return null;
  }
  return {
    agent: known.id,
    ...(saved ? { conversation } : {}),
    ...(hasMessages === true ? { hasMessages } : {}),
    ...(typeof title === 'string' && title ? { title } : {}),
  };
}

function parseProjectZones(data: AppData, path: string, zones: unknown): AppData {
  const project = findProject(data.projects, path);
  return project ? replaceProject(data, project, parseZones(zones, project)) : data;
}

function parseTabs(
  data: AppData,
  project: string,
  { tabs, activeTab, zones }: Record<string, unknown>,
): AppData {
  const stored = Array.isArray(tabs) ? tabs : [];
  const added = stored.reduce<AppData>((result, tab) => parseTab(result, project, tab) ?? result, data);
  const opened = parseProjectZones(added, project, zones);
  const active = typeof activeTab === 'string' ? activateTab(opened, project, activeTab) : null;
  const first = findProject(opened.projects, project)?.tabs[0];
  return active ?? (first ? activateTab(opened, project, tabKey(first)) : null) ?? opened;
}

function parseTab(data: AppData, project: string, tab: unknown): AppData | null {
  if (typeof tab === 'string') {
    return openTab(data, project, tab);
  }
  if (isRecord(tab) && tab['kind'] === 'diff') {
    return parseDiffTab(data, project, tab);
  }
  if (!isRecord(tab) || tab['kind'] !== 'terminal') {
    return null;
  }
  const { id, cwd, label, shell, name, pinned } = tab;
  if (typeof id !== 'string' || typeof cwd !== 'string') {
    return null;
  }
  const opened = openTerminalTab(
    data,
    project,
    id,
    cwd,
    parseTabAgent(tab) ?? undefined,
    typeof label === 'string' ? label : undefined,
    shell === 'cmd' ? shell : undefined,
  );
  if (!opened) {
    return null;
  }
  const named = typeof name === 'string' ? (renameTerminalTab(opened, project, id, name) ?? opened) : opened;
  return pinned === true ? (setTabPinned(named, project, id, true) ?? named) : named;
}

function parseDiffTab(
  data: AppData,
  project: string,
  { path, previousPath }: Record<string, unknown>,
): AppData | null {
  const found = findProject(data.projects, project);
  if (typeof path !== 'string' || !found || diffTab(found)) {
    return null;
  }
  return openDiffTab(data, project, path, typeof previousPath === 'string' ? previousPath : null);
}

function parseActiveProject(stored: unknown, projects: Project[]): string | null {
  const active = typeof stored === 'string' ? findProject(projects, stored) : null;
  return (active ?? projects[0])?.path ?? null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
