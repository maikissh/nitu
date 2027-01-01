import { AgentId, Tab, TerminalTab } from '../../../../data/models';
import {
  DIFF_TAB_KEY,
  isAgentTab,
  isDiffTab,
  isTerminalTab,
} from '../../../../data/projects/workspace/tabs';
import { findAgent } from '../../../../data/terminals/agents/agents';
import { fileName, normalizePath } from '../../../../data/values/paths/file-paths';
import { IconName } from '../../../../shared/icon/icon';
import { texts } from '../../../../texts/texts';

export interface TabLabel {
  path: string;
  name: string;
  folder: string | null;
}

export function tabLabels(paths: readonly string[]): TabLabel[] {
  const tabs = paths.map((path) => {
    const separator = path.startsWith('/') ? '/' : '\\';
    const folders = normalizePath(path).split(separator).slice(0, -1);
    return { path, name: fileName(path), folders, separator };
  });
  return tabs.map((tab) => {
    const others = tabs.filter((other) => other !== tab && other.name === tab.name);
    if (others.length === 0) {
      return { path: tab.path, name: tab.name, folder: null };
    }
    const suffix = (folders: string[], depth: number) => folders.slice(-depth).join(tab.separator);
    let depth = 1;
    while (
      depth < tab.folders.length &&
      others.some((other) => suffix(other.folders, depth) === suffix(tab.folders, depth))
    ) {
      depth += 1;
    }
    return { path: tab.path, name: tab.name, folder: suffix(tab.folders, depth) };
  });
}

export interface TabItem {
  key: string;
  name: string;
  folder: string | null;
  title: string;
  terminal: boolean;
  diff: boolean;
  pinned: boolean;
  icon: IconName;
}

export function tabItems(
  tabs: readonly Tab[],
  shell: string,
  typed: ReadonlyMap<string, AgentId> = new Map(),
): TabItem[] {
  const files = tabLabels(tabs.filter((tab) => typeof tab === 'string'));
  const terminals = tabs.filter(isTerminalTab);
  return tabs.map((tab) => {
    if (typeof tab === 'string') {
      const { path, name, folder } = files.find((file) => file.path === tab)!;
      return { key: path, name, folder, title: path, terminal: false, diff: false, pinned: false, icon: 'file' };
    }
    if (isDiffTab(tab)) {
      return {
        key: DIFF_TAB_KEY,
        name: fileName(tab.path),
        folder: null,
        title: texts().projects.changesCount(tab.path),
        terminal: false,
        diff: true,
        pinned: false,
        icon: 'file-diff',
      };
    }
    const agentOf = (other: TerminalTab) =>
      findAgent(isAgentTab(other) ? other.agent : typed.get(other.id));
    const agent = agentOf(tab);
    const baseOf = (other: TerminalTab) =>
      agentOf(other)?.name ?? (isAgentTab(other) ? undefined : (other.label ?? other.shell)) ?? shell;
    const base = baseOf(tab);
    const same = terminals.filter((other) => !other.name && baseOf(other) === base);
    const automatic = same.length > 1 ? `${base} ${same.indexOf(tab) + 1}` : base;
    const name = tab.name ?? automatic;
    const title = isAgentTab(tab) && tab.title ? `${tab.title}\n${tab.cwd}` : tab.cwd;
    const icon = agent?.icon ?? 'terminal';
    return { key: tab.id, name, folder: null, title, terminal: true, diff: false, pinned: !!tab.pinned, icon };
  });
}
