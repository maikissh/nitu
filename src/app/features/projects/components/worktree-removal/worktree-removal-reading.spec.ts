import { RemovalReading, changeKeys, discardsSomething, needsAskingAgain, needsForce } from './worktree-removal-reading';

const seen: RemovalReading = {
  kind: 'delete',
  root: '/code.worktrees/fix',
  branch: 'fix',
  lock: null,
  changes: ['modified:/code.worktrees/fix/a'],
  submodules: false,
  drafts: false,
  terminals: false,
};

describe('changeKeys', () => {
  it('tells apart what happens to each file', () => {
    const change = { path: '/a', previousPath: null, lines: null };

    expect(changeKeys([{ ...change, kind: 'new' }, { ...change, kind: 'deleted' }])).toEqual([
      'new:/a',
      'deleted:/a',
    ]);
  });
});

describe('needsAskingAgain', () => {
  it('goes on when nothing new has appeared', () => {
    expect(needsAskingAgain(seen, seen)).toBe(false);
    expect(needsAskingAgain(seen, { ...seen, changes: [] })).toBe(false);
  });

  it('asks again for new changes, new drafts, a lost branch or another state', () => {
    const fresh: Partial<RemovalReading>[] = [
      { changes: [...seen.changes, 'new:/b'] },
      { drafts: true },
      { submodules: true },
      { branch: null },
      { kind: 'locked' },
    ];

    for (const part of fresh) {
      expect(needsAskingAgain(seen, { ...seen, ...part })).toBe(true);
    }
  });
});

describe('needsForce', () => {
  it('is true with changes or submodules, not with unsaved text', () => {
    const clean = { ...seen, changes: [] };

    expect(needsForce(seen)).toBe(true);
    expect(needsForce({ ...clean, submodules: true })).toBe(true);
    expect(needsForce({ ...clean, drafts: true })).toBe(false);
  });
});

describe('discardsSomething', () => {
  it('is true with changes, submodules or unsaved text', () => {
    expect(discardsSomething({ ...seen, changes: [], submodules: true })).toBe(true);
    expect(discardsSomething(seen)).toBe(true);
    expect(discardsSomething({ ...seen, changes: [] })).toBe(false);
    expect(discardsSomething({ ...seen, changes: [], drafts: true })).toBe(true);
  });
});
