import { isCommandKeyHeld } from '../../../../../data/values/shortcuts/command-key';
import type { System } from '../../../../../data/models';
import { TreeRow } from '../rows/file-tree-rows';

export type TreeKeyAction =
  | { kind: 'move'; index: number }
  | { kind: 'expand' | 'collapse' | 'open' | 'rename'; index: number };

export function treeKeyAction(
  rows: readonly TreeRow[],
  index: number,
  key: string,
): TreeKeyAction | null {
  const row = rows[index];
  if (!row) {
    return null;
  }
  const move = (target: number): TreeKeyAction => ({
    kind: 'move',
    index: Math.max(0, Math.min(target, rows.length - 1)),
  });
  switch (key) {
    case 'ArrowDown':
      return move(index + 1);
    case 'ArrowUp':
      return move(index - 1);
    case 'Home':
      return move(0);
    case 'End':
      return move(rows.length - 1);
    case 'ArrowRight':
      if (row.kind !== 'folder') {
        return null;
      }
      if (!row.expanded) {
        return { kind: 'expand', index };
      }
      return rows[index + 1]?.level > row.level ? move(index + 1) : null;
    case 'ArrowLeft': {
      if (row.expanded) {
        return { kind: 'collapse', index };
      }
      const above = rows.slice(0, index).map((other) => other.level < row.level);
      const parent = above.lastIndexOf(true);
      return parent < 0 ? null : move(parent);
    }
    case 'Enter':
    case ' ':
      if (row.kind === 'file') {
        return { kind: 'open', index };
      }
      if (row.kind === 'folder') {
        return { kind: row.expanded ? 'collapse' : 'expand', index };
      }
      return null;
    case 'F2':
      return row.kind === 'file' || row.kind === 'folder' ? { kind: 'rename', index } : null;
    default:
      return null;
  }
}

export type TreeClipboardAction = 'cut' | 'paste' | 'cancel';

export function treeClipboardAction(
  rows: readonly TreeRow[],
  index: number,
  press: { key: string; ctrlKey: boolean; altKey: boolean; metaKey: boolean; shiftKey: boolean },
  system: System,
): TreeClipboardAction | null {
  const row = rows[index];
  const otherKey = system === 'macos' ? press.ctrlKey : press.metaKey;
  if (!row || press.altKey || otherKey || press.shiftKey) {
    return null;
  }
  if (!isCommandKeyHeld(press, system)) {
    return press.key === 'Escape' ? 'cancel' : null;
  }
  if (press.key.toLowerCase() === 'x') {
    return row.kind === 'file' || row.kind === 'folder' ? 'cut' : null;
  }
  return press.key.toLowerCase() === 'v' && row.kind !== 'draft' ? 'paste' : null;
}
