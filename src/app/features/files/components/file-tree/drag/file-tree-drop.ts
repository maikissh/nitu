import { isAtOrInside } from '../../../../../data/projects/folders/moved-paths';
import { isSamePath, parentFolder } from '../../../../../data/values/paths/file-paths';
import { TreeRow } from '../rows/file-tree-rows';

export interface Edges {
  top: number;
  bottom: number;
}

export function folderFor(root: string, row: TreeRow | null): string | null {
  if (!row) {
    return root;
  }
  if (row.kind === 'folder') {
    return row.id;
  }
  if (row.kind === 'file') {
    return parentFolder(row.id);
  }
  return row.kind === 'message' ? row.id.slice(0, row.id.indexOf('\u0000')) : null;
}

export function dropFolder(root: string, source: string, row: TreeRow | null): string | null {
  const folder = folderFor(root, row);
  const allowed =
    folder !== null && !isSamePath(folder, parentFolder(source)) && !isAtOrInside(folder, source);
  return allowed ? folder : null;
}

export function edgeStep(y: number, { top, bottom }: Edges, margin: number): number {
  if (y < top + margin) {
    return -margin / 2;
  }
  return y > bottom - margin ? margin / 2 : 0;
}
