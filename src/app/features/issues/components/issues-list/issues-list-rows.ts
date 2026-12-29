import { IssueGroup, IssueGroupKind } from '../../logic/issue-groups';
import { Issue } from '../../../../data/issues/github-issues';
import { texts } from '../../../../texts/texts';

export interface GroupRow {
  kind: 'group';
  id: string;
  group: IssueGroupKind;
  name: string;
  count: number;
  expanded: boolean;
}

export interface IssueRow {
  kind: 'issue';
  id: string;
  group: IssueGroupKind;
  issue: Issue;
  column: string | null;
  expanded: boolean;
}

export type IssuesListRow = GroupRow | IssueRow;

export function buildIssueRows(
  groups: readonly IssueGroup[],
  folded: ReadonlySet<IssueGroupKind>,
  opened: ReadonlySet<string>,
): IssuesListRow[] {
  return groups.flatMap(({ kind, issues }) => {
    const expanded = !folded.has(kind);
    const group: GroupRow = {
      kind: 'group',
      id: `group-${kind}`,
      group: kind,
      name: kind === 'other' ? texts().issues.otherGroup : texts().issues.columns[kind],
      count: issues.length,
      expanded,
    };
    const rows = expanded
      ? issues.map<IssueRow>(({ issue, column }) => ({
          kind: 'issue',
          id: `issue-${issue.number}`,
          group: kind,
          issue,
          column: kind === 'other' ? (column ?? texts().issues.noColumn) : null,
          expanded: opened.has(issue.url),
        }))
      : [];
    return [group, ...rows];
  });
}
