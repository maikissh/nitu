import { AppData, Project } from '../models';
import { isPathInside, isSamePath, normalizePath } from '../values/paths/file-paths';
import { findProject, replaceProject } from './projects';

export function openTab(data: AppData, projectPath: string, path: string): AppData | null {
  const project = findProject(data.projects, projectPath);
  if (!project || !isPathInside(path, project.path)) {
    return null;
  }
  const existing = findTab(project, path);
  const tab = existing ?? normalizePath(path);
  const tabs = existing ? project.tabs : [...project.tabs, tab];
  return replaceProject(data, project, { ...project, tabs, activeTab: tab });
}

export function closeTab(data: AppData, projectPath: string, path: string): AppData | null {
  const project = findProject(data.projects, projectPath);
  const closed = project && findTab(project, path);
  if (!project || !closed) {
    return null;
  }
  const index = project.tabs.indexOf(closed);
  const tabs = project.tabs.filter((tab) => tab !== closed);
  const neighbor = tabs[index] ?? tabs[index - 1] ?? null;
  const activeTab = project.activeTab === closed ? neighbor : project.activeTab;
  return replaceProject(data, project, { ...project, tabs, activeTab });
}

export function activateTab(data: AppData, projectPath: string, path: string): AppData | null {
  const project = findProject(data.projects, projectPath);
  const tab = project && findTab(project, path);
  return project && tab ? replaceProject(data, project, { ...project, activeTab: tab }) : null;
}

export function activateTabNumber(
  data: AppData,
  projectPath: string,
  number: number,
): AppData | null {
  const tab = findProject(data.projects, projectPath)?.tabs[number - 1];
  return tab === undefined ? null : activateTab(data, projectPath, tab);
}

export function hasTab(projects: readonly Project[], projectPath: string, path: string): boolean {
  const project = findProject(projects, projectPath);
  return !!project && findTab(project, path) !== null;
}

function findTab(project: Project, path: string): string | null {
  return project.tabs.find((tab) => isSamePath(tab, path)) ?? null;
}
