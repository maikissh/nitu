import { IssuesListRow } from './issues-list-rows';

export type IssuesListAction = { kind: 'move'; index: number } | { kind: 'toggle'; index: number };

export function issuesListKeyAction(
  rows: readonly IssuesListRow[],
  index: number,
  key: string,
): IssuesListAction | null {
  const row = rows[index];
  if (!row) {
    return null;
  }
  const move = (target: number): IssuesListAction => ({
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
      if (row.expanded) {
        return { kind: 'toggle', index };
      }
      return row.kind === 'issue' ? move(rows.findIndex((other) => other.id === `group-${row.group}`)) : null;
    case 'ArrowRight':
      if (!row.expanded) {
        return { kind: 'toggle', index };
      }
      return row.kind === 'group' && rows[index + 1]?.kind === 'issue' ? move(index + 1) : null;
    case 'Enter':
      return { kind: 'toggle', index };
    default:
      return null;
  }
}
