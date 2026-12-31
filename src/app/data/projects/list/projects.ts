import { AppData, Project } from '../../models';
import { isAbsolutePath, isPathInside, isSamePath, normalizePath } from '../../values/paths/file-paths';
import { originalProject } from '../worktrees/original-project';

export function findProject(projects: readonly Project[], path: string): Project | null {
  return projects.find((project) => isSamePath(project.path, path)) ?? null;
}

export function addProject(data: AppData, path: string): AppData | null {
  if (!isAbsolutePath(path)) {
    return null;
  }
  const existing = findProject(data.projects, path);
  if (existing) {
    return { ...data, activeProject: existing.path };
  }
  const project: Project = {
    path: normalizePath(path),
    tabs: [],
    activeTab: null,
  };
  return { ...data, projects: [...data.projects, project], activeProject: project.path };
}

export function setRemoveProjectUnasked(data: AppData, unasked: boolean): AppData {
  return { ...data, removeProjectUnasked: unasked };
}

export function setOpenWithoutGitUnasked(data: AppData, unasked: boolean): AppData {
  return { ...data, openWithoutGitUnasked: unasked };
}

export function activateProject(data: AppData, path: string): AppData | null {
  const project = findProject(data.projects, path);
  return project ? { ...data, activeProject: project.path } : null;
}

export function setProjectCollapsed(data: AppData, path: string, collapsed: boolean): AppData | null {
  const project = originalProject(data.projects, path);
  return project ? replaceProject(data, project, { ...project, collapsed }) : null;
}

export function setExpandedFolders(
  data: AppData,
  path: string,
  folders: readonly string[],
): AppData | null {
  const project = findProject(data.projects, path);
  if (!project) {
    return null;
  }
  const expanded = folders.filter((folder) => isPathInside(folder, project.path));
  return replaceProject(data, project, { ...project, expanded });
}

export function replaceProject(data: AppData, previous: Project, next: Project): AppData {
  return {
    ...data,
    projects: data.projects.map((project) => (project === previous ? next : project)),
  };
}
