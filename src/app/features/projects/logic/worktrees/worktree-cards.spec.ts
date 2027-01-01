import { Project, Worktree } from '../../../../data/models';
import {
  FolderState,
  WorktreeReading,
  buildWorktreeCards,
  goneWorktrees,
  looseWorktrees,
  matchingWorktree,
} from './worktree-cards';

function project(path: string, worktreeOf?: string): Project {
  return { path, tabs: [], activeTab: null, ...(worktreeOf ? { worktreeOf } : {}) };
}

function worktree(path: string, changes: Partial<Worktree> = {}): Worktree {
  return {
    path,
    root: path,
    branch: path.slice(1),
    commit: 'abc1234',
    original: false,
    locked: null,
    missing: false,
    ...changes,
  };
}

function reading(worktrees: Worktree[], folders: Record<string, boolean> = {}): WorktreeReading {
  return {
    worktrees,
    folders: new Map(
      Object.entries(folders).map(([path, exists]): [string, FolderState] => [
        path,
        { exists, branch: exists ? 'read' : null },
      ]),
    ),
  };
}

const main = worktree('/a', { original: true });

describe('buildWorktreeCards', () => {
  it('gives one card before the first reading, with the open worktrees', () => {
    const cards = buildWorktreeCards([project('/a'), project('/fix', '/a')], '/a', null);

    expect(cards.map(({ path, main: first, open }) => [path, first, open])).toEqual([
      ['/a', true, true],
      ['/fix', false, true],
    ]);
  });

  it('puts the original first and keeps the order of Git, open or not', () => {
    const cards = buildWorktreeCards(
      [project('/a'), project('/two', '/a')],
      '/a',
      reading([main, worktree('/one', { branch: null }), worktree('/two')]),
    );

    expect(cards.map(({ path, open }) => [path, open])).toEqual([
      ['/a', true],
      ['/one', false],
      ['/two', true],
    ]);
    expect([cards[1].branch, cards[1].commit]).toEqual([null, 'abc1234']);
  });

  it('shows a missing worktree only when it is locked or still open', () => {
    const cards = buildWorktreeCards(
      [project('/a'), project('/kept', '/a')],
      '/a',
      reading(
        [
          main,
          worktree('/gone', { missing: true }),
          worktree('/usb', { missing: true, locked: '' }),
          worktree('/kept', { missing: true }),
        ],
        { '/kept': false },
      ),
    );

    expect(cards.map(({ path, missing }) => [path, missing])).toEqual([
      ['/a', false],
      ['/usb', true],
      ['/kept', true],
    ]);
  });

  it('keeps an open worktree that Git does not list', () => {
    const cards = buildWorktreeCards(
      [project('/a'), project('/fix', '/a')],
      '/a',
      reading([], { '/a': true, '/fix': false }),
    );

    expect(cards.map(({ branch, missing }) => [branch, missing])).toEqual([
      ['read', false],
      [null, true],
    ]);
  });

  it('gives a loose worktree only its own card, without the house', () => {
    const cards = buildWorktreeCards(
      [project('/fix')],
      '/fix',
      reading([main, worktree('/fix'), worktree('/other')]),
    );

    expect(cards.map(({ path, main: first }) => [path, first])).toEqual([['/fix', false]]);
  });
});

describe('looseWorktrees', () => {
  const projects = [project('/a'), project('/fix'), project('/open', '/a')];
  const worktrees = [main, worktree('/fix'), worktree('/open'), worktree('/new')];

  it('finds the loose projects that are worktrees of the original', () => {
    expect(looseWorktrees(projects, '/a', worktrees)).toEqual(['/fix']);
  });

  it('finds none from a loose worktree', () => {
    expect(looseWorktrees([...projects, project('/new')], '/fix', worktrees)).toEqual([]);
  });
});

describe('goneWorktrees', () => {
  const projects = [project('/a'), project('/fix', '/a')];
  const gone = (worktrees: Worktree[], exists: boolean) =>
    goneWorktrees(projects, '/a', reading(worktrees, { '/fix': exists }));

  it('finds a worktree that Git marks as missing or no longer lists', () => {
    expect(gone([main, worktree('/fix', { missing: true })], false)).toEqual(['/fix']);
    expect(gone([main], false)).toEqual(['/fix']);
  });

  it('keeps what Git does not confirm as gone', () => {
    expect(gone([], false)).toEqual([]);
    expect(gone([main], true)).toEqual([]);
    expect(gone([main, worktree('/fix')], false)).toEqual([]);
    expect(gone([main, worktree('/fix', { missing: true, locked: 'usb' })], false)).toEqual([]);
  });

  it('keeps a worktree opened after the reading started', () => {
    expect(goneWorktrees(projects, '/a', reading([main]))).toEqual([]);
  });
});

describe('matchingWorktree', () => {
  const worktrees = [main, worktree('/fix/app', { root: '/fix' })];

  it('finds the worktree by the folder it opens or by its root', () => {
    expect(matchingWorktree(worktrees, '/a', '/fix')).toBe(1);
    expect(matchingWorktree(worktrees, '/a', '/fix/app/')).toBe(1);
  });

  it('does not take the original, another folder or a list without the original project', () => {
    expect(matchingWorktree(worktrees, '/a', '/a')).toBe(-1);
    expect(matchingWorktree(worktrees, '/a', '/fix/other')).toBe(-1);
    expect(matchingWorktree(worktrees, '/fix/app', '/a')).toBe(-1);
    expect(matchingWorktree([], '/a', '/fix')).toBe(-1);
  });
});
