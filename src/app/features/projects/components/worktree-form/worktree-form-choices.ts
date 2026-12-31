import { Branch } from '../../../../data/projects/worktrees/git-worktrees';
import { joinPath } from '../../../../data/values/paths/file-paths';

export function normalizeBranchName(written: string): string {
  return written.trim().replace(/\s+/g, '-');
}

export function buildWorktreePath(folder: string, branch: string): string {
  return joinPath(folder, branch.replaceAll('/', '-'));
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
