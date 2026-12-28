import { IssueBoard } from '../models';
import { createInitialData } from '../storage/initial-data';
import { parseStoredData } from '../storage/stored-data';
import { addProject } from '../projects/list/projects';
import {
  cleanIssueBoard,
  hasEveryColumn,
  isSameIssueBoard,
  matchColumns,
  setIssueBoard,
} from './issue-board';

const board: IssueBoard = { id: 'B', title: 'app', todo: '1', doing: '2', done: '3' };
const data = () => addProject(createInitialData(), '/code/app')!;

describe('cleanIssueBoard', () => {
  it('keeps only a well formed board', () => {
    expect(cleanIssueBoard({ ...board, extra: 1 })).toEqual(board);
    for (const value of [null, 'B', [], { ...board, id: '' }, { ...board, done: 3 }, { ...board, done: '1' }]) {
      expect(cleanIssueBoard(value)).toBeNull();
    }
  });
});

describe('setIssueBoard', () => {
  it('sets and removes the board without changing the input', () => {
    const before = data();

    const set = setIssueBoard(before, '/code/app', board)!;

    expect(set.projects[0].issueBoard).toEqual(board);
    expect(before.projects[0].issueBoard).toBeUndefined();
    expect('issueBoard' in setIssueBoard(set, '/code/app', null)!.projects[0]).toBe(false);
  });

  it('refuses an unknown project and a wrong board', () => {
    expect(setIssueBoard(data(), '/code/other', board)).toBeNull();
    expect(setIssueBoard(data(), '/code/app', { ...board, todo: '' })).toBeNull();
  });

  it('is read back from the stored data, and a wrong one is left out without damaging it', () => {
    const stored = (issueBoard: unknown) =>
      parseStoredData({ ...data(), projects: [{ path: '/code/app', tabs: [], activeTab: null, issueBoard }] })!;

    expect(stored(board).projects[0].issueBoard).toEqual(board);
    expect(stored({ id: 'B' }).projects).toHaveLength(1);
    expect(stored({ id: 'B' }).projects[0].issueBoard).toBeUndefined();
  });
});

describe('isSameIssueBoard', () => {
  it('compares what is stored', () => {
    expect(isSameIssueBoard(board, { ...board })).toBe(true);
    expect(isSameIssueBoard(null, null)).toBe(true);
    expect(isSameIssueBoard(board, null)).toBe(false);
    expect(isSameIssueBoard(board, { ...board, doing: '4' })).toBe(false);
  });
});

describe('matchColumns', () => {
  const options = (...names: string[]) => names.map((name, index) => ({ id: String(index + 1), name }));

  it('recognizes the columns of GitHub', () => {
    expect(matchColumns(options('Done', 'Todo', 'In Progress'))).toEqual({ todo: '2', doing: '3', done: '1' });
    expect(matchColumns(options('Backlog', 'Doing', 'Done'))).toBeNull();
  });

  it('knows when a stored column is gone', () => {
    expect(hasEveryColumn(board, options('a', 'b', 'c'))).toBe(true);
    expect(hasEveryColumn(board, options('a', 'b'))).toBe(false);
  });
});
