import { ErrorsListRow } from './errors-list-rows';

export type ErrorsListAction =
  | { kind: 'move'; index: number }
  | { kind: 'fold'; index: number }
  | { kind: 'open'; index: number };

export function errorsListKeyAction(
  rows: readonly ErrorsListRow[],
  index: number,
  key: string,
): ErrorsListAction | null {
  const row = rows[index];
  if (!row) {
    return null;
  }
  const move = (target: number): ErrorsListAction => ({
    kind: 'move',
    index: Math.min(Math.max(target, 0), rows.length - 1),
  });
  switch (key) {
    case 'ArrowUp':
      return move(index - 1);
    case 'ArrowDown':
      return move(index + 1);
    case 'Home':
      return move(0);
    case 'End':
      return move(rows.length - 1);
    case 'ArrowLeft':
      if (row.kind === 'error') {
        return move(rows.findIndex((other) => other.id === row.path));
      }
      return row.expanded ? { kind: 'fold', index } : null;
    case 'ArrowRight':
      if (row.kind === 'error') {
        return null;
      }
      return row.expanded ? move(index + 1) : { kind: 'fold', index };
    case 'Enter':
      return { kind: row.kind === 'file' ? 'fold' : 'open', index };
    default:
      return null;
  }
}
