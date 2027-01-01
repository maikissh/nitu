import { Branch } from '../../../../data/projects/worktrees/git-worktrees';
import { isWindowsPath, joinPath } from '../../../../data/values/paths/file-paths';
import { windowsFolderName } from '../../../../data/values/paths/windows-names';

export function normalizeBranchName(written: string): string {
  return written.trim().replace(/\s+/g, '-');
}

export function buildWorktreePath(folder: string, branch: string): string {
  const name = isWindowsPath(folder) ? windowsFolderName(branch) : branch.replaceAll('/', '-');
  return joinPath(folder, name);
}

export function branchKey({ name, remote }: Branch): string {
  return `${remote ? 'remote' : 'local'}:${name}`;
}

export function freeBranches(branches: readonly Branch[]): Branch[] {
  const locals = new Set(branches.filter(({ remote }) => !remote).map(({ name }) => name));
  return branches.filter((branch) =>
    branch.remote ? !locals.has(branch.local) : branch.worktree === null,
  );
}

export function defaultBaseKey(branches: readonly Branch[], current: string | null): string {
  const found = branches.find(({ name, remote }) => !remote && name === current);
  return found ? branchKey(found) : '';
}
