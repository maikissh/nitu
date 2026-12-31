import { AppData, Project, QuickCommand } from '../../models';
import { isAbsolutePath, isSamePath, normalizePath } from '../../values/paths/file-paths';
import { findProject, replaceProject } from '../list/projects';
import { originalProject } from './original-project';

export function worktreesOf(projects: readonly Project[], original: string): Project[] {
  return projects.filter(
    (project) => project.worktreeOf !== undefined && isSamePath(project.worktreeOf, original),
  );
}

export function openWorktree(data: AppData, original: string, path: string): AppData | null {
  const root = originalProject(data.projects, original);
  if (!root || !isAbsolutePath(path)) {
    return null;
  }
  const existing = findProject(data.projects, path);
  if (existing) {
    const joined = joinWorktree(data, root.path, existing.path) ?? data;
    return { ...joined, activeProject: existing.path };
  }
  const worktree: Project = {
    path: normalizePath(path),
    worktreeOf: root.path,
    tabs: [],
    activeTab: null,
  };
  return { ...data, projects: [...data.projects, worktree], activeProject: worktree.path };
}

export function joinWorktree(data: AppData, original: string, path: string): AppData | null {
  const root = originalProject(data.projects, original);
  const loose = findProject(data.projects, path);
  if (!root || !loose || loose === root || loose.worktreeOf !== undefined) {
    return null;
  }
  const { name, color, icon, collapsed, checkErrors, issueBoard, ...own } = loose;
  const followers = worktreesOf(data.projects, loose.path);
  const replaced = replaceProject(data, loose, { ...own, worktreeOf: root.path });
  const joined = moveQuickCommands(replaced, loose.path, root.path);
  return {
    ...joined,
    projects: joined.projects.map((project) =>
      followers.includes(project) ? { ...project, worktreeOf: root.path } : project,
    ),
  };
}

function moveQuickCommands(data: AppData, from: string, to: string): AppData {
  const commands = data.quickCommands ?? [];
  const moved = commands.filter(({ project }) => project !== null && isSamePath(project, from));
  if (!moved.length) {
    return data;
  }
  let { lastQuickCommand } = data;
  const quickCommands = commands.flatMap((command): QuickCommand[] => {
    if (!moved.includes(command)) {
      return [command];
    }
    const twin = commands.find(
      (other) =>
        (other.project === null || isSamePath(other.project, to)) &&
        other.label === command.label &&
        other.command === command.command &&
        other.enter === command.enter,
    );
    if (!twin) {
      return [{ ...command, project: to }];
    }
    lastQuickCommand = lastQuickCommand === command.id ? twin.id : lastQuickCommand;
    return [];
  });
  return { ...data, quickCommands, ...(lastQuickCommand === undefined ? {} : { lastQuickCommand }) };
}

export function moveProject(data: AppData, path: string, index: number): AppData | null {
  const originals = data.projects.filter((project) => project.worktreeOf === undefined);
  const moved = findProject(originals, path);
  if (!moved || index < 0 || index >= originals.length || originals.indexOf(moved) === index) {
    return null;
  }
  const reordered = originals.filter((project) => project !== moved);
  reordered.splice(index, 0, moved);
  const projects = reordered.flatMap((project) => [project, ...worktreesOf(data.projects, project.path)]);
  return { ...data, projects };
}

export function removeProject(data: AppData, path: string): AppData | null {
  const removed = findProject(data.projects, path);
  if (!removed) {
    return null;
  }
  const gone = new Set([removed, ...worktreesOf(data.projects, removed.path)]);
  const projects = data.projects.filter((project) => !gone.has(project));
  const active = data.activeProject === null ? null : findProject(data.projects, data.activeProject);
  if (!active || !gone.has(active)) {
    return { ...data, projects };
  }
  const index = data.projects.indexOf(removed);
  const next =
    (removed.worktreeOf === undefined ? null : findProject(projects, removed.worktreeOf)) ??
    data.projects.slice(index).find((project) => !gone.has(project) && !project.worktreeOf) ??
    data.projects
      .slice(0, index)
      .reverse()
      .find((project) => !gone.has(project) && !project.worktreeOf);
  return { ...data, projects, activeProject: next?.path ?? null };
}
