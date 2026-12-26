import { FolderEntry } from '../../../../data/models';
import { compareNames } from '../../../../data/values/text/names';

export type FolderListing =
  | { kind: 'loaded'; entries: FolderEntry[] }
  | { kind: 'failed'; reason: string };

export interface TreeRow {
  id: string;
  kind: 'folder' | 'file' | 'message' | 'draft';
  name: string;
  level: number;
  position: number;
  siblings: number;
  expanded: boolean;
  ignored: boolean;
  empty?: boolean;
}

export interface TreeDraft {
  folder: string;
  isFolder: boolean;
  place: 'start' | 'end' | { after: string };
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
  draft: TreeDraft | null = null,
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
  const addDraft = (folder: string, level: number) =>
    rows.push({
      id: `${folder}\u0000draft`,
      kind: 'draft',
      name: '',
      level,
      position: 1,
      siblings: 1,
      expanded: false,
      ignored: false,
    });
  const addFolder = (folder: string, level: number) => {
    const listing = listings.get(folder);
    const place = draft?.folder === folder ? draft.place : null;
    const after = typeof place === 'object' ? place?.after : undefined;
    const listed = listing?.kind === 'loaded' && listing.entries.some((entry) => entry.path === after);
    if (place === 'start' || (after !== undefined && !listed)) {
      addDraft(folder, level);
    }
    if (!listing) {
      addMessage(folder, level, 'Cargando…');
    } else if (listing.kind === 'failed') {
      addMessage(folder, level, listing.reason);
    } else if (listing.entries.length === 0 && place === null) {
      addMessage(folder, level, 'Carpeta vacía');
    } else {
      listing.entries.forEach((entry, index) => {
        const open = entry.isFolder && expanded.has(entry.path);
        const inside = listings.get(entry.path);
        const empty = inside?.kind === 'loaded' ? inside.entries.length === 0 : entry.empty;
        rows.push({
          id: entry.path,
          kind: entry.isFolder ? 'folder' : 'file',
          name: entry.name,
          level,
          position: index + 1,
          siblings: listing.entries.length,
          expanded: open,
          ignored: entry.ignored,
          ...(entry.isFolder && empty ? { empty: true } : {}),
        });
        if (open) {
          addFolder(entry.path, level + 1);
        }
        if (entry.path === after) {
          addDraft(folder, level);
        }
      });
    }
    if (place === 'end') {
      addDraft(folder, level);
    }
  };
  addFolder(root, 1);
  return rows;
}
