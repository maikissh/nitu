import { ClaudeUsage } from './terminals/claude-usage';
export type Theme = 'dark' | 'light' | 'system';

export type AgentId = 'claude' | 'opencode' | 'codex' | 'copilot' | 'zcode';

export interface TabAgent {
  agent: AgentId;
  conversation: string;
  hasMessages?: boolean;
  title?: string;
}

export interface TerminalTab extends Partial<TabAgent> {
  kind: 'terminal';
  id: string;
  cwd: string;
  label?: string;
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

export type AlertSetting = 'sound' | 'notification';

export type Tab = string | TerminalTab;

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

export interface Project {
  path: string;
  collapsed?: boolean;
  expanded?: string[];
  tabs: Tab[];
  activeTab: string | null;
  zones?: ZoneSplit;
  recentAgents?: string[];
}

export type PanelSide = 'projects' | 'files';

export type PanelWidths = Record<PanelSide, number>;

export interface AppData {
  version: number;
  theme: Theme;
  zoom?: number;
  wheelZoom?: boolean;
  panelWidths: PanelWidths;
  hiddenPanels?: PanelSide[];
  agents?: Partial<Record<AgentId, AgentSettings>>;
  agentsChosen?: boolean;
  claudeUsage?: ClaudeUsage;
  usageRemaining?: boolean;
  newFiles?: string[];
  formattedFiles?: string[];
  quickCommands?: QuickCommand[];
  lastQuickCommand?: string;
  alerts?: Partial<Record<AlertSetting, boolean>>;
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

export type UnreadableReason = 'notText' | 'notUtf8' | 'tooLarge' | 'missing' | 'denied';

export type FileContents =
  | { kind: 'text'; text: string; fingerprint: string }
  | { kind: 'unreadable'; reason: UnreadableReason };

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
  | { kind: 'unreadable'; reason: string }
  | { kind: 'damagedDrafts'; backupPaths: string[] }
  | { kind: 'unreadableDrafts'; reason: string };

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
