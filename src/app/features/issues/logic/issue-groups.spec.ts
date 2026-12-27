import { Issue } from '../../../data/issues/github-issues';
import { MAX_DONE_ISSUES, groupIssues } from './issue-groups';

const columns = { todo: '1', doing: '2', done: '3' };
const options = [
  { id: '1', name: 'Todo' },
  { id: '2', name: 'In Progress' },
  { id: '3', name: 'Done' },
  { id: '4', name: 'Review' },
];

function issue(number: number, status: string | null, closedAt: string | null = null): Issue {
  return {
    number,
    title: `Issue ${number}`,
    body: '',
    url: `https://github.com/me/app/issues/${number}`,
    closed: closedAt !== null,
    closedAt,
    labels: [],
    assignees: [],
    status,
  };
}

const numbers = (issues: Issue[]) =>
  groupIssues(issues, columns, options).map((group) => [group.kind, group.issues.map(({ issue }) => issue.number)]);

describe('groupIssues', () => {
  it('groups by column in board order, with closed ones always done', () => {
    const issues = [
      issue(1, '2'),
      issue(2, '1'),
      issue(3, '4'),
      issue(4, null),
      issue(5, '1', '2026-12-01T00:00:00Z'),
      issue(6, '3'),
      issue(7, '1'),
    ];

    expect(numbers(issues)).toEqual([
      ['todo', [2, 7]],
      ['doing', [1]],
      ['other', [3, 4]],
      ['done', [6, 5]],
    ]);
    expect(groupIssues(issues, columns, options)[2].issues.map(({ column }) => column)).toEqual(['Review', null]);
  });

  it('keeps the empty groups except the one of other columns', () => {
    expect(numbers([])).toEqual([
      ['todo', []],
      ['doing', []],
      ['done', []],
    ]);
  });

  it('shows the latest done ones, with the open ones first', () => {
    const closed = Array.from({ length: MAX_DONE_ISSUES + 5 }, (_, index) =>
      issue(index + 1, '3', `2026-11-${String(index + 1).padStart(2, '0')}T00:00:00Z`),
    );

    const [, , [, done]] = numbers([...closed, issue(99, '3')]);

    expect(done).toHaveLength(MAX_DONE_ISSUES);
    expect(done.slice(0, 3)).toEqual([99, 25, 24]);
    expect(done.at(-1)).toBe(7);
  });
});
