import { parentFolder } from '../../../../../data/values/paths/file-paths';
import { Entry } from '../drag/file-tree-drag';
import { TreeRow } from '../rows/file-tree-rows';

export function treeMenuTarget(
  root: string,
  row: TreeRow | null | undefined,
): { folder: string; entry: Entry | null } {
  if (!row || (row.kind !== 'file' && row.kind !== 'folder')) {
    return { folder: root, entry: null };
  }
  const isFolder = row.kind === 'folder';
  return {
    folder: isFolder ? row.id : parentFolder(row.id),
    entry: { path: row.id, name: row.name, isFolder },
  };
}
