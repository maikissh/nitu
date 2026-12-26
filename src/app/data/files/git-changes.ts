import { invoke } from '@tauri-apps/api/core';

import { GitChange, GitChangeKind } from '../models';
import { isPathInside, isSamePath, normalizePath } from '../values/paths/file-paths';

export function readGitChanges(path: string): Promise<GitChange[]> {
  return invoke<GitChange[]>('git_changes', { path });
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
