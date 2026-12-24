import { FolderEntry } from '../../../../data/models';
import { compareNames } from '../../../../data/values/text/names';

export type FolderListing =
  | { kind: 'loaded'; entries: FolderEntry[] }
  | { kind: 'failed'; reason: string };

export interface TreeRow {
  id: string;
  kind: 'folder' | 'file' | 'message';
  name: string;
  level: number;
  position: number;
  siblings: number;
  expanded: boolean;
  ignored: boolean;
}

export function sortEntries(entries: readonly FolderEntry[]): FolderEntry[] {
  return [...entries].sort(
    (first, second) =>
      Number(second.isFolder) - Number(first.isFolder) || compareNames(first.name, second.name),
  );
}

export function buildTreeRows(
  root: string,
  listings: ReadonlyMap<string, FolderListing>,
  expanded: ReadonlySet<string>,
): TreeRow[] {
  const rows: TreeRow[] = [];
  const addMessage = (folder: string, level: number, name: string) =>
    rows.push({
      id: `${folder}\u0000`,
      kind: 'message',
      name,
      level,
      position: 1,
      siblings: 1,
      expanded: false,
      ignored: false,
    });
  const addFolder = (folder: string, level: number) => {
    const listing = listings.get(folder);
    if (!listing) {
      addMessage(folder, level, 'Cargando…');
    } else if (listing.kind === 'failed') {
      addMessage(folder, level, listing.reason);
    } else if (listing.entries.length === 0) {
      addMessage(folder, level, 'Carpeta vacía');
    } else {
      listing.entries.forEach((entry, index) => {
        const open = entry.isFolder && expanded.has(entry.path);
        rows.push({
          id: entry.path,
          kind: entry.isFolder ? 'folder' : 'file',
          name: entry.name,
          level,
          position: index + 1,
          siblings: listing.entries.length,
          expanded: open,
          ignored: entry.ignored,
        });
        if (open) {
          addFolder(entry.path, level + 1);
        }
      });
    }
  };
  addFolder(root, 1);
  return rows;
}
