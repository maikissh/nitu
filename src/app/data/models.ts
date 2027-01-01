import { ClaudeUsage } from './terminals/agents/claude-usage';
export type Theme = 'dark' | 'light' | 'system';

export type Locale = 'en' | 'es';

export type TitleBar = 'nitu' | 'system';

export type TrayIcon = 'normal' | 'logo-white' | 'logo-green';

export type AgentId =
  | 'claude'
  | 'codex'
  | 'opencode'
  | 'copilot'
  | 'cursor'
  | 'gemini'
  | 'pi'
  | 'antigravity'
  | 'grok'
  | 'qwen-code'
  | 'kimi'
  | 'dsh'
  | 'zcode'
  | 'muse'
  | 'opencode2';

export type LanguageId =
  | 'typescript'
  | 'javascript'
  | 'html'
  | 'css'
  | 'scss'
  | 'java'
  | 'angular'
  | 'spring-boot';

export type ErrorSource = 'typescript' | 'angular' | 'web' | 'java';

export type Severity = 'error' | 'warning';

export type System = 'linux' | 'windows' | 'macos';

export type ShortcutId =
  | 'find-file'
  | 'filter-files'
  | 'show-changes'
  | 'show-errors'
  | 'show-issues'
  | 'find-text'
  | 'save'
  | 'new-terminal'
  | 'close-tab'
  | 'go-to-tab'
  | 'go-to-project'
  | 'send-to-agent'
  | 'zoom-in'
  | 'zoom-out'
  | 'zoom-reset'
  | 'open-settings';

export interface Shortcut {
  id: ShortcutId;
  keys: Record<System, readonly string[]>;
}

export type CustomShortcuts = Partial<Record<ShortcutId, readonly string[]>>;

export interface PackageState {
  language: LanguageId;
  package: string;
  installed: string | null;
  version: string;
}

export interface TabAgent {
  agent: AgentId;
  conversation?: string;
  hasMessages?: boolean;
  title?: string;
}

export type TerminalShell = 'cmd';

export interface TerminalTab extends Partial<TabAgent> {
  kind: 'terminal';
  id: string;
  cwd: string;
  shell?: TerminalShell;
  label?: string;
  name?: string;
  pinned?: boolean;
}

export type AgentTab = TerminalTab & TabAgent;

export interface AgentSettings {
  hidden?: boolean;
  args?: string;
}

export interface QuickCommand {
  id: string;
  label: string;
  command: string;
  enter: boolean;
  project: string | null;
}

export type AlertSound = 'classic' | 'bell' | 'drop' | 'rise' | 'soft';

export type AlertSoundChoice = AlertSound | 'none';

export interface AlertSettings {
  sound: boolean;
  volume: number;
  sameSound: boolean;
  doneSound: AlertSoundChoice;
  askingSound: AlertSoundChoice;
  doneNotification: boolean;
  askingNotification: boolean;
}

export type StoredAlertSettings = Partial<AlertSettings> & { notification?: boolean };

export interface DiffTab {
  kind: 'diff';
  path: string;
  previousPath?: string;
}

export type Tab = string | TerminalTab | DiffTab;

export type SplitDirection = 'right' | 'down';

export interface Zone {
  id: string;
  tabs: string[];
  active: string | null;
}

export interface ZoneSplit {
  direction: SplitDirection;
  size: number;
  first: ZoneNode;
  second: ZoneNode;
}

export type ZoneNode = Zone | ZoneSplit;

export type ProjectColor =
  | 'red'
  | 'orange'
  | 'amber'
  | 'lime'
  | 'green'
  | 'cyan'
  | 'blue'
  | 'violet'
  | 'magenta'
  | 'pink'
  | 'gray';

export type ProjectIcon =
  | 'code'
  | 'folder'
  | 'terminal'
  | 'braces'
  | 'git-branch'
  | 'globe'
  | 'server'
  | 'database'
  | 'package'
  | 'book'
  | 'rocket'
  | 'star';

export interface IssueBoard {
  id: string;
  title: string;
  todo: string;
  doing: string;
  done: string;
}

export interface Project {
  path: string;
  worktreeOf?: string;
  name?: string;
  color?: ProjectColor;
  icon?: ProjectIcon;
  collapsed?: boolean;
  checkErrors?: boolean;
  issueBoard?: IssueBoard;
  expanded?: string[];
  tabs: Tab[];
  activeTab: string | null;
  zones?: ZoneSplit;
  recentAgents?: string[];
}

export interface Worktree {
  path: string;
  root: string;
  branch: string | null;
  commit: string;
  original: boolean;
  locked: string | null;
  missing: boolean;
}

export interface EditorSettings {
  fontSize: number;
  lineWrapping: boolean;
  tabSize: number | null;
  spellCheck: boolean;
  spellingLanguage: SpellingLanguage | null;
  ownWords: readonly string[];
}

export type SpellingLanguage = Locale | 'both';

export interface TerminalSettings {
  font: string;
  fontSize: number;
}

export type PanelSide = 'projects' | 'files';

export type PanelWidths = Record<PanelSide, number>;

export interface AppData {
  version: number;
  theme: Theme;
  zoom?: number;
  wheelZoom?: boolean;
  reduceMotion?: boolean;
  trayIcon?: TrayIcon;
  titleBar?: TitleBar;
  locale?: Locale;
  editor?: Partial<EditorSettings>;
  terminal?: Partial<TerminalSettings>;
  panelWidths: PanelWidths;
  hiddenPanels?: PanelSide[];
  agents?: Partial<Record<AgentId, AgentSettings>>;
  agentsChosen?: boolean;
  languages?: LanguageId[];
  languagesChosen?: boolean;
  askErrorCheck?: boolean;
  removeProjectUnasked?: boolean;
  openWithoutGitUnasked?: boolean;
  closePinnedUnasked?: boolean;
  claudeUsage?: ClaudeUsage;
  usageRemaining?: boolean;
  newFiles?: string[];
  codeFiles?: string[];
  quickCommands?: QuickCommand[];
  lastQuickCommand?: string;
  alerts?: StoredAlertSettings;
  shortcuts?: CustomShortcuts;
  projects: Project[];
  activeProject: string | null;
}

export interface FolderEntry {
  name: string;
  path: string;
  isFolder: boolean;
  ignored: boolean;
  empty?: boolean;
}

export type GitChangeKind = 'modified' | 'new' | 'deleted';

export interface GitChange {
  path: string;
  kind: GitChangeKind;
}

export interface LineCount {
  added: number;
  removed: number;
}

export interface ListedChange extends GitChange {
  previousPath: string | null;
  lines: LineCount | null;
}

export type ChangeList =
  | { status: 'ok'; changes: ListedChange[] }
  | { status: 'no-repository' }
  | { status: 'no-git' };

export type FileDiff = { deleted: boolean } & (
  | { status: 'diff'; text: string }
  | { status: 'unchanged' }
  | { status: 'not-text' }
  | { status: 'too-large' }
);

export type UnreadableReason = 'notText' | 'notUtf8' | 'tooLarge' | 'missing' | 'denied';

export type FileContents =
  | { kind: 'text'; text: string; fingerprint: string }
  | { kind: 'unreadable'; reason: UnreadableReason };

export type FileStamp =
  | { kind: 'found'; modified: string; size: number }
  | { kind: 'missing' }
  | { kind: 'unknown' };

export type SaveResult = { kind: 'saved'; fingerprint: string } | { kind: 'conflict' };

export interface Draft {
  project: string;
  path: string;
  fingerprint: string;
  text: string;
}

export interface PendingDraft {
  project: string;
  path: string;
  fingerprint: string;
  readText: () => string;
}

export type LoadProblem =
  | { kind: 'damaged'; backupPath: string }
  | { kind: 'unreadable'; reason: unknown }
  | { kind: 'damagedDrafts'; backupPaths: string[] }
  | { kind: 'unreadableDrafts'; reason: unknown };

export interface TextMatch {
  path: string;
  line: number;
  column: number;
  length: number;
  preview: string;
  previewStart: number;
}

export type TextSearch =
  | { kind: 'finished'; matches: TextMatch[]; cut: 'matches' | 'time' | null }
  | { kind: 'cancelled' };

export interface FileMatch {
  path: string;
  positions: number[];
}

export interface WebProblem {
  code: string;
  file?: string;
  [data: string]: string | undefined;
}

export interface CodeError {
  path: string;
  line: number;
  endLine?: number;
  column: number;
  code: string;
  message: string;
  problem?: WebProblem;
  severity: Severity;
  source: ErrorSource;
}

export type TypeSetup =
  | { status: 'ready'; configs: string[]; missing: string[]; angularMissing: string[] }
  | { status: 'no-config' }
  | { status: 'no-typescript'; missing: string[] }
  | { status: 'no-node' };

export type TypeCheck = { status: 'ok'; errors: CodeError[] } | { status: 'cancelled' };

export interface ClipboardContent {
  html: string;
  text: string;
}
