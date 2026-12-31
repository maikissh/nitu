import { AppData, IssueBoard } from '../models';
import { replaceProject } from '../projects/list/projects';
import { originalProject } from '../projects/worktrees/original-project';

export type IssueColumns = Pick<IssueBoard, 'todo' | 'doing' | 'done'>;

export interface ColumnOption {
  id: string;
  name: string;
}

export const ISSUE_COLUMN_KEYS: readonly (keyof IssueColumns)[] = ['todo', 'doing', 'done'];

const GITHUB_COLUMN_NAMES: IssueColumns = { todo: 'todo', doing: 'in progress', done: 'done' };

export function cleanIssueBoard(value: unknown): IssueBoard | null {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const { id, title, todo, doing, done } = value as Record<string, unknown>;
  const texts = [id, title, todo, doing, done];
  if (
    !texts.every((text): text is string => typeof text === 'string' && text !== '') ||
    new Set([todo, doing, done]).size !== 3
  ) {
    return null;
  }
  return { id, title, todo, doing, done } as IssueBoard;
}

export function isSameIssueBoard(first: IssueBoard | null, second: IssueBoard | null): boolean {
  if (!first || !second) {
    return first === second;
  }
  return (['id', 'title', 'todo', 'doing', 'done'] as const).every((key) => first[key] === second[key]);
}

export function matchColumns(options: readonly ColumnOption[]): IssueColumns | null {
  const [todo, doing, done] = ISSUE_COLUMN_KEYS.map(
    (key) => options.find(({ name }) => name.trim().toLowerCase() === GITHUB_COLUMN_NAMES[key])?.id,
  );
  return todo && doing && done ? { todo, doing, done } : null;
}

export function hasEveryColumn(columns: IssueColumns, options: readonly ColumnOption[]): boolean {
  return ISSUE_COLUMN_KEYS.every((key) => options.some(({ id }) => id === columns[key]));
}

export function setIssueBoard(data: AppData, path: string, board: IssueBoard | null): AppData | null {
  const project = originalProject(data.projects, path);
  const cleaned = cleanIssueBoard(board);
  if (!project || (board !== null && !cleaned)) {
    return null;
  }
  const { issueBoard: _, ...rest } = project;
  return replaceProject(data, project, cleaned ? { ...rest, issueBoard: cleaned } : rest);
}
