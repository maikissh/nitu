import {
  AgentTab,
  AppData,
  DiffTab,
  Project,
  SplitDirection,
  Tab,
  TabAgent,
  TerminalShell,
  TerminalTab,
  ZoneSplit,
} from '../../models';
import { isAbsolutePath, isPathInside, isSamePath, normalizePath } from '../../values/paths/file-paths';
import { findProject, replaceProject } from '../list/projects';
import { DIFF_TAB_KEY, isDiffTab, isTerminalTab, tabKey } from './tab-kinds';
import {
  activeZone,
  dropTab,
  moveTab,
  pinTab,
  placeTab,
  resizeZones,
  showTab,
  splitZone,
  zonesOf,
} from './zones';

export { DIFF_TAB_KEY, isDiffTab, isTerminalTab, tabKey };

export const MAX_TAB_NAME = 60;

export function isAgentTab(tab: Tab): tab is AgentTab {
  return isTerminalTab(tab) && !!tab.agent;
}

export function fileTabs(project: Project): string[] {
  return project.tabs.filter((tab) => typeof tab === 'string');
}

export function activeFile(project: Project): string | null {
  const active = activeTabOf(project);
  return typeof active === 'string' ? active : null;
}

export function diffTab(project: Project): DiffTab | null {
  return project.tabs.find(isDiffTab) ?? null;
}

export function activeDiff(project: Project): DiffTab | null {
  const active = activeTabOf(project);
  return active !== null && isDiffTab(active) ? active : null;
}

export function activeTerminal(project: Project): TerminalTab | null {
  const active = activeTabOf(project);
  return active !== null && isTerminalTab(active) ? active : null;
}

export function findTerminal(
  projects: readonly Project[],
  projectPath: string,
  id: string,
): TerminalTab | null {
  const tabs = findProject(projects, projectPath)?.tabs ?? [];
  return tabs.filter(isTerminalTab).find((tab) => tab.id === id) ?? null;
}

export function openTabBehind(data: AppData, projectPath: string, path: string): AppData | null {
  const project = findProject(data.projects, projectPath);
  const opened = openTab(data, projectPath, path);
  if (!project || !opened || project.activeTab === null) {
    return opened;
  }
  if (findFile(project, path) !== null) {
    return data;
  }
  const added = findProject(opened.projects, projectPath)!;
  return replaceProject(opened, added, showTab(added, project.activeTab));
}

export function openTab(data: AppData, projectPath: string, path: string): AppData | null {
  const project = findProject(data.projects, projectPath);
  if (!project || !isPathInside(path, project.path)) {
    return null;
  }
  const existing = findFile(project, path);
  if (existing !== null) {
    return replaceProject(data, project, showTab(project, existing));
  }
  const tab = normalizePath(path);
  const added = { ...project, tabs: [...project.tabs, tab] };
  return replaceProject(data, project, placeTab(added, tab, activeZone(project).id));
}

export function openDiffTab(
  data: AppData,
  projectPath: string,
  path: string,
  previousPath: string | null = null,
): AppData | null {
  const project = findProject(data.projects, projectPath);
  if (!project || !isPathInside(path, project.path)) {
    return null;
  }
  const tab: DiffTab = {
    kind: 'diff',
    path: normalizePath(path),
    ...(previousPath !== null && isPathInside(previousPath, project.path)
      ? { previousPath: normalizePath(previousPath) }
      : {}),
  };
  const open = diffTab(project);
  if (!open) {
    const added = { ...project, tabs: [...project.tabs, tab] };
    return replaceProject(data, project, placeTab(added, DIFF_TAB_KEY, activeZone(project).id));
  }
  const tabs = project.tabs.map((other) => (other === open ? tab : other));
  return replaceProject(data, project, showTab({ ...project, tabs }, DIFF_TAB_KEY));
}

export function openTerminalTab(
  data: AppData,
  projectPath: string,
  id: string,
  cwd: string,
  agent?: TabAgent,
  label?: string,
  shell?: TerminalShell,
): AppData | null {
  const project = findProject(data.projects, projectPath);
  if (!project || !isFreeTerminalId(project, id) || !isAbsolutePath(cwd)) {
    return null;
  }
  const added = {
    ...project,
    tabs: [
      ...project.tabs,
      {
        kind: 'terminal' as const,
        id,
        cwd,
        ...agent,
        ...(label ? { label } : {}),
        ...(shell ? { shell } : {}),
      },
    ],
  };
  return replaceProject(data, project, placeTab(added, id, activeZone(project).id));
}

export function splitWithTerminal(
  data: AppData,
  projectPath: string,
  zoneId: string,
  direction: SplitDirection,
  newZoneId: string,
  id: string,
): AppData | null {
  const project = findProject(data.projects, projectPath);
  if (!project || !isFreeTerminalId(project, id)) {
    return null;
  }
  const source = zonesOf(project).find((zone) => zone.id === zoneId)?.active;
  const shell = source ? findTerminal(data.projects, projectPath, source)?.shell : undefined;
  const terminal: TerminalTab = {
    kind: 'terminal',
    id,
    cwd: project.path,
    ...(shell ? { shell } : {}),
  };
  const added = { ...project, tabs: [...project.tabs, terminal] };
  const split = splitZone(added, zoneId, direction, newZoneId, id);
  return split && replaceProject(data, project, split);
}

export function splitWithTab(
  data: AppData,
  projectPath: string,
  zoneId: string,
  direction: SplitDirection,
  newZoneId: string,
  key: string,
): AppData | null {
  const project = findProject(data.projects, projectPath);
  const tab = project ? findTab(project, key) : null;
  const split = tab !== null && splitZone(project!, zoneId, direction, newZoneId, tabKey(tab));
  return split ? replaceProject(data, project!, split) : null;
}

export function moveTabToZone(
  data: AppData,
  projectPath: string,
  key: string,
  zoneId: string,
  index: number,
): AppData | null {
  const project = findProject(data.projects, projectPath);
  const tab = project ? findTab(project, key) : null;
  const moved = tab !== null && moveTab(project!, tabKey(tab), zoneId, index);
  return moved ? replaceProject(data, project!, moved) : null;
}

export function resizeZoneBorder(
  data: AppData,
  projectPath: string,
  path: string,
  size: number,
): AppData | null {
  const project = findProject(data.projects, projectPath);
  if (!project?.zones) {
    return null;
  }
  const zones = resizeZones(project.zones, path, size) as ZoneSplit;
  return replaceProject(data, project, { ...project, zones });
}

export function activateZone(data: AppData, projectPath: string, zoneId: string): AppData | null {
  const project = findProject(data.projects, projectPath);
  const zone = project && zonesOf(project).find((each) => each.id === zoneId);
  if (!zone?.active || zone.active === project!.activeTab) {
    return null;
  }
  return replaceProject(data, project!, { ...project!, activeTab: zone.active });
}

export function setTerminalFolder(
  data: AppData,
  projectPath: string,
  id: string,
  cwd: string,
): AppData | null {
  const project = findProject(data.projects, projectPath);
  const terminal = findTerminal(data.projects, projectPath, id);
  if (!project || !terminal || terminal.cwd === cwd || !isAbsolutePath(cwd)) {
    return null;
  }
  const tabs = project.tabs.map((tab) => (tab === terminal ? { ...terminal, cwd } : tab));
  return replaceProject(data, project, { ...project, tabs });
}

export function renameTerminalTab(
  data: AppData,
  projectPath: string,
  id: string,
  name: string,
): AppData | null {
  const project = findProject(data.projects, projectPath);
  const tab = findTerminal(data.projects, projectPath, id);
  const chosen = name.trim().slice(0, MAX_TAB_NAME).trim();
  if (!project || !tab || (tab.name ?? '') === chosen) {
    return null;
  }
  const { name: _, ...unnamed } = tab;
  const renamed: TerminalTab = chosen ? { ...unnamed, name: chosen } : unnamed;
  const tabs = project.tabs.map((other) => (other === tab ? renamed : other));
  return replaceProject(data, project, { ...project, tabs });
}

export function setTabPinned(
  data: AppData,
  projectPath: string,
  id: string,
  pinned: boolean,
): AppData | null {
  const project = findProject(data.projects, projectPath);
  const changed = project && pinTab(project, id, pinned);
  return changed ? replaceProject(data, project!, changed) : null;
}

export function setClosePinnedUnasked(data: AppData, unasked: boolean): AppData {
  return { ...data, closePinnedUnasked: unasked };
}

export function updateAgentTab(
  data: AppData,
  projectPath: string,
  id: string,
  changes: Partial<TabAgent>,
): AppData | null {
  const project = findProject(data.projects, projectPath);
  const tab = findTerminal(data.projects, projectPath, id);
  if (!project || !tab || !isAgentTab(tab)) {
    return null;
  }
  const updated: AgentTab = { ...tab, ...changes };
  if ((Object.keys(changes) as (keyof TabAgent)[]).every((key) => tab[key] === updated[key])) {
    return null;
  }
  const tabs = project.tabs.map((other) => (other === tab ? updated : other));
  return replaceProject(data, project, { ...project, tabs });
}

export function endAgentTab(data: AppData, projectPath: string, id: string): AppData | null {
  const project = findProject(data.projects, projectPath);
  const tab = findTerminal(data.projects, projectPath, id);
  if (!project || !tab || !isAgentTab(tab)) {
    return null;
  }
  const { name, pinned } = tab;
  const shell: TerminalTab = {
    kind: 'terminal',
    id,
    cwd: tab.cwd,
    ...(name ? { name } : {}),
    ...(pinned ? { pinned } : {}),
  };
  const tabs = project.tabs.map((other) => (other === tab ? shell : other));
  return replaceProject(data, project, { ...project, tabs });
}

export function closeTab(data: AppData, projectPath: string, key: string): AppData | null {
  const project = findProject(data.projects, projectPath);
  const closed = project ? findTab(project, key) : null;
  if (!project || closed === null) {
    return null;
  }
  return replaceProject(data, project, dropTab(project, tabKey(closed)));
}

export function activateTab(data: AppData, projectPath: string, key: string): AppData | null {
  const project = findProject(data.projects, projectPath);
  const tab = project ? findTab(project, key) : null;
  return project && tab !== null
    ? replaceProject(data, project, showTab(project, tabKey(tab)))
    : null;
}

export function activateTabNumber(
  data: AppData,
  projectPath: string,
  number: number,
): AppData | null {
  const project = findProject(data.projects, projectPath);
  const key = project && activeZone(project).tabs[number - 1];
  return key ? activateTab(data, projectPath, key) : null;
}

export function useAgentTab(data: AppData, projectPath: string, id: string): AppData | null {
  const project = findProject(data.projects, projectPath);
  const tab = findTerminal(data.projects, projectPath, id);
  if (!project || !tab || !isAgentTab(tab) || project.recentAgents?.[0] === id) {
    return null;
  }
  const earlier = (project.recentAgents ?? []).filter(
    (other) => other !== id && !!findTerminal(data.projects, projectPath, other),
  );
  return replaceProject(data, project, { ...project, recentAgents: [id, ...earlier] });
}

export function agentToSendTo(project: Project): AgentTab | null {
  const agents = project.tabs.filter(isAgentTab);
  const used = (project.recentAgents ?? []).flatMap((id) => agents.filter((tab) => tab.id === id));
  return used[0] ?? agents.at(-1) ?? null;
}

export function hasTab(projects: readonly Project[], projectPath: string, path: string): boolean {
  const project = findProject(projects, projectPath);
  return !!project && findFile(project, path) !== null;
}

function activeTabOf(project: Project): Tab | null {
  return project.activeTab === null ? null : findTab(project, project.activeTab);
}

export function findTab(project: Project, key: string): Tab | null {
  const other = project.tabs.find((tab) => typeof tab !== 'string' && tabKey(tab) === key);
  return other ?? findFile(project, key);
}

function isFreeTerminalId(project: Project, id: string): boolean {
  return !!id && id !== DIFF_TAB_KEY && !isAbsolutePath(id) && findTab(project, id) === null;
}

function findFile(project: Project, path: string): string | null {
  return fileTabs(project).find((tab) => isSamePath(tab, path)) ?? null;
}
