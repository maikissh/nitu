import { Project, Worktree } from '../../../../data/models';
import { findProject } from '../../../../data/projects/list/projects';
import { worktreesOf } from '../../../../data/projects/worktrees/worktrees';
import { isSamePath } from '../../../../data/values/paths/file-paths';

export interface FolderState {
  exists: boolean;
  branch: string | null;
}

export interface WorktreeReading {
  worktrees: readonly Worktree[];
  folders: ReadonlyMap<string, FolderState>;
}

export interface WorktreeCard {
  path: string;
  branch: string | null;
  commit: string | null;
  main: boolean;
  open: boolean;
  locked: string | null;
  missing: boolean;
}

export function buildWorktreeCards(
  projects: readonly Project[],
  project: string,
  reading: WorktreeReading | null,
): WorktreeCard[] {
  const worktrees = reading?.worktrees ?? [];
  const toCard = (path: string, open: boolean, main: boolean): WorktreeCard => {
    const listed = findWorktree(worktrees, path);
    const folder = reading?.folders.get(path);
    return {
      path,
      branch: listed ? listed.branch : (folder?.branch ?? null),
      commit: listed?.commit ?? null,
      main,
      open,
      locked: listed?.locked ?? null,
      missing: (open && folder?.exists === false) || listed?.missing === true,
    };
  };
  const own = findWorktree(worktrees, project);
  const main = toCard(project, true, own?.original !== false);
  if (!main.main) {
    return [main];
  }
  const opened = worktreesOf(projects, project);
  const listed = worktrees.flatMap(({ path, locked, missing }): WorktreeCard[] => {
    if (isSamePath(path, project)) {
      return [];
    }
    const existing = findProject(projects, path);
    if (existing) {
      return opened.includes(existing) ? [toCard(existing.path, true, false)] : [];
    }
    return missing && locked === null ? [] : [toCard(path, false, false)];
  });
  const unlisted = opened
    .filter(({ path }) => !findWorktree(worktrees, path))
    .map(({ path }) => toCard(path, true, false));
  return [main, ...listed, ...unlisted];
}

export function looseWorktrees(
  projects: readonly Project[],
  project: string,
  worktrees: readonly Worktree[],
): string[] {
  if (!findWorktree(worktrees, project)?.original) {
    return [];
  }
  return worktrees.flatMap(({ path, original }) => {
    const existing = original ? null : findProject(projects, path);
    return existing && existing.worktreeOf === undefined ? [existing.path] : [];
  });
}

export function goneWorktrees(
  projects: readonly Project[],
  project: string,
  { worktrees, folders }: WorktreeReading,
): string[] {
  if (!findWorktree(worktrees, project)?.original) {
    return [];
  }
  return worktreesOf(projects, project)
    .filter(({ path }) => {
      const folder = folders.get(path);
      if (!folder) {
        return false;
      }
      const listed = findWorktree(worktrees, path);
      return listed ? listed.missing && listed.locked === null : !folder.exists;
    })
    .map(({ path }) => path);
}

export function matchingWorktree(
  worktrees: readonly Worktree[],
  project: string,
  folder: string,
): number {
  if (!findWorktree(worktrees, project)?.original) {
    return -1;
  }
  return worktrees.findIndex(
    ({ path, root, original }) => !original && (isSamePath(path, folder) || isSamePath(root, folder)),
  );
}

export function findWorktree(worktrees: readonly Worktree[], path: string): Worktree | null {
  return worktrees.find((worktree) => isSamePath(worktree.path, path)) ?? null;
}
