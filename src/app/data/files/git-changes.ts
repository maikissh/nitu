import { invoke } from '@tauri-apps/api/core';

import { ChangeList, FileDiff, GitChange, GitChangeKind } from '../models';
import { isPathInside, isSamePath, normalizePath } from '../values/paths/file-paths';

const MAX_SHOWN_COUNT = 99;

export function readGitChanges(path: string): Promise<GitChange[]> {
  return invoke<GitChange[]>('git_changes', { path });
}

export function readChangeList(path: string): Promise<ChangeList> {
  return invoke<ChangeList>('git_change_list', { path });
}

export function readFileDiff(
  project: string,
  path: string,
  previousPath: string | null,
): Promise<FileDiff> {
  return invoke<FileDiff>('git_file_diff', { project, path, previousPath });
}

export function countChanges(changes: readonly GitChange[], root: string): number {
  const inside = changes
    .filter(
      ({ path }) => isSamePath(path, root) || isPathInside(path, root) || isPathInside(root, path),
    )
    .map(({ path }) => normalizePath(path));
  return new Set(inside).size;
}

export function formatChangeCount(count: number): string {
  if (count === 0) {
    return '';
  }
  return count > MAX_SHOWN_COUNT ? `${MAX_SHOWN_COUNT}+` : String(count);
}

export function changeFor(
  changes: readonly GitChange[],
  path: string,
): Exclude<GitChangeKind, 'deleted'> | null {
  const own = changes.find(
    (change) => isSamePath(change.path, path) || (change.kind === 'new' && isPathInside(path, change.path)),
  );
  if (own) {
    return own.kind === 'new' ? 'new' : 'modified';
  }
  const inside = changes.filter(
    (change) => change.kind !== 'deleted' && isPathInside(normalizePath(change.path), path),
  );
  if (inside.length === 0) {
    return null;
  }
  return inside.some((change) => change.kind === 'modified') ? 'modified' : 'new';
}
