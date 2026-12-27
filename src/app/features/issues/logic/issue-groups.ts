import { Issue } from '../../../data/issues/github-issues';
import { ColumnOption, IssueColumns } from '../../../data/issues/issue-board';

export type IssueGroupKind = 'todo' | 'doing' | 'other' | 'done';

export interface GroupedIssue {
  issue: Issue;
  column: string | null;
}

export interface IssueGroup {
  kind: IssueGroupKind;
  issues: GroupedIssue[];
}

export const MAX_DONE_ISSUES = 20;

export function groupIssues(
  issues: readonly Issue[],
  columns: IssueColumns,
  options: readonly ColumnOption[],
): IssueGroup[] {
  const groups: Record<IssueGroupKind, GroupedIssue[]> = { todo: [], doing: [], other: [], done: [] };
  for (const issue of issues) {
    const column = options.find(({ id }) => id === issue.status)?.name ?? null;
    groups[groupFor(issue, columns)].push({ issue, column });
  }
  const closedAt = ({ issue }: GroupedIssue) => (issue.closed ? (issue.closedAt ?? '') : '\uffff');
  groups.done = [...groups.done]
    .sort((first, second) => closedAt(second).localeCompare(closedAt(first), 'en'))
    .slice(0, MAX_DONE_ISSUES);
  return (['todo', 'doing', 'other', 'done'] as const)
    .filter((kind) => kind !== 'other' || groups.other.length > 0)
    .map((kind) => ({ kind, issues: groups[kind] }));
}

function groupFor({ closed, status }: Issue, columns: IssueColumns): IssueGroupKind {
  if (closed || status === columns.done) {
    return 'done';
  }
  if (status === columns.todo) {
    return 'todo';
  }
  return status === columns.doing ? 'doing' : 'other';
}
