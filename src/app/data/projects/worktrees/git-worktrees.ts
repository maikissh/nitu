import { invoke } from '@tauri-apps/api/core';

import { Worktree } from '../../models';

export interface Branch {
  name: string;
  remote: boolean;
  local: string;
  worktree: string | null;
}

export type Branches =
  | { status: 'noGit' | 'noRepository' | 'noCommits' }
  | { status: 'ok'; folder: string; current: string | null; branches: Branch[] };

export type WorktreeBranch =
  | { kind: 'new'; name: string; base: { name: string; remote: boolean } }
  | { kind: 'local' | 'remote'; name: string };

export interface NewWorktree {
  worktree: Worktree;
  notCopied: { path: string; cause: unknown }[];
}

export function readWorktrees(path: string, known: readonly string[]): Promise<Worktree[]> {
  return invoke<Worktree[]>('git_worktrees', { path, known });
}

export function readBranches(path: string): Promise<Branches> {
  return invoke<Branches>('git_branches', { path });
}

export function worktreeHasSubmodules(root: string): Promise<boolean> {
  return invoke<boolean>('git_worktree_has_submodules', { root });
}

export function removeWorktree(path: string, root: string, force: boolean): Promise<void> {
  return invoke('git_remove_worktree', { path, root, force });
}

export function addWorktree(path: string, branch: WorktreeBranch): Promise<NewWorktree> {
  return invoke<NewWorktree>('git_add_worktree', { path, branch });
}
