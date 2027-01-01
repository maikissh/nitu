import { AppData, Project, ZoneNode, ZoneSplit } from '../../models';
import { isPathInside, isSamePath, normalizePath } from '../../values/paths/file-paths';
import { findProject, replaceProject } from '../list/projects';
import { fileTabs, isDiffTab } from '../workspace/tabs';
import { dropTab, isZoneSplit } from '../workspace/zones';

export function isAtOrInside(path: string, entry: string): boolean {
  return isSamePath(path, entry) || isPathInside(path, entry);
}

export function movedPath(path: string, from: string, to: string): string | null {
  return isAtOrInside(path, from)
    ? normalizePath(to) + normalizePath(path).slice(normalizePath(from).length)
    : null;
}

export function movePaths(
  data: AppData,
  projectPath: string,
  from: string,
  to: string,
): AppData | null {
  const project = findProject(data.projects, projectPath);
  if (
    !project ||
    !isPathInside(from, project.path) ||
    !isPathInside(to, project.path) ||
    normalizePath(from) === normalizePath(to) ||
    isPathInside(to, from)
  ) {
    return null;
  }
  const moved = (path: string) => movedPath(path, from, to) ?? path;
  const isLeftover = (path: string) => isAtOrInside(path, to) && !isAtOrInside(path, from);
  const movedList = (paths: readonly string[]) => [
    ...new Set(paths.filter((path) => !isLeftover(path)).map(moved)),
  ];
  const cleared = fileTabs(project).filter(isLeftover).reduce(dropTab, project);
  const next: Project = {
    ...cleared,
    tabs: cleared.tabs.map((tab) => {
      if (typeof tab === 'string') {
        return moved(tab);
      }
      return isDiffTab(tab) ? { ...tab, path: moved(tab.path) } : tab;
    }),
    activeTab: cleared.activeTab === null ? null : moved(cleared.activeTab),
    ...(cleared.zones ? { zones: moveZones(cleared.zones, moved) as ZoneSplit } : {}),
    ...(cleared.expanded ? { expanded: [...new Set(cleared.expanded.map(moved))] } : {}),
  };
  return {
    ...replaceProject(data, project, next),
    ...(data.codeFiles ? { codeFiles: movedList(data.codeFiles) } : {}),
    ...(data.newFiles ? { newFiles: movedList(data.newFiles) } : {}),
  };
}

function moveZones(node: ZoneNode, moved: (path: string) => string): ZoneNode {
  if (isZoneSplit(node)) {
    return { ...node, first: moveZones(node.first, moved), second: moveZones(node.second, moved) };
  }
  const active = node.active === null ? null : moved(node.active);
  return { ...node, tabs: node.tabs.map(moved), active };
}
