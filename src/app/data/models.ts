export type Theme = 'dark' | 'light' | 'system';

export interface Project {
  path: string;
  expanded: boolean;
  folder: string | null;
  tabs: string[];
  activeTab: string | null;
}

export type PanelSide = 'projects' | 'files';

export type PanelWidths = Record<PanelSide, number>;

export interface AppData {
  version: number;
  theme: Theme;
  panelWidths: PanelWidths;
  projects: Project[];
  activeProject: string | null;
}

export interface FolderEntry {
  name: string;
  path: string;
  isFolder: boolean;
  ignored: boolean;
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
