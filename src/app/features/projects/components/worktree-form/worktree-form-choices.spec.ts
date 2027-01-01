import {
  buildWorktreePath,
  defaultBaseKey,
  freeBranches,
  normalizeBranchName,
} from './worktree-form-choices';

const branch = (name: string, remote = false, worktree: string | null = null) => ({
  name,
  remote,
  local: remote ? name.slice(name.indexOf('/') + 1) : name,
  worktree,
});

describe('normalizeBranchName', () => {
  it('turns spaces into hyphens and keeps slashes', () => {
    expect(normalizeBranchName('  dev/exportar   csv ')).toBe('dev/exportar-csv');
    expect(normalizeBranchName('   ')).toBe('');
  });
});

describe('buildWorktreePath', () => {
  it('turns slashes into hyphens in the folder, on both systems', () => {
    expect(buildWorktreePath('/code/a.worktrees', 'dev/x/y')).toBe('/code/a.worktrees/dev-x-y');
    expect(buildWorktreePath('C:\\code\\a.worktrees', 'dev/x')).toBe('C:\\code\\a.worktrees\\dev-x');
    expect(buildWorktreePath('C:\\code\\a.worktrees', 'aux')).toBe('C:\\code\\a.worktrees\\aux-');
    expect(buildWorktreePath('/code/a.worktrees', 'aux')).toBe('/code/a.worktrees/aux');
  });
});

describe('freeBranches', () => {
  it('leaves out the open ones and the remote ones that already have a local branch', () => {
    const branches = [
      branch('develop', false, '/a'),
      branch('old'),
      branch('origin/develop', true),
      branch('origin/old', true),
      branch('origin/new', true),
    ];

    expect(freeBranches(branches).map(({ name }) => name)).toEqual(['old', 'origin/new']);
  });
});

describe('defaultBaseKey', () => {
  it('is the current local branch, or none', () => {
    const branches = [branch('origin/main', true), branch('main')];

    expect(defaultBaseKey(branches, 'main')).toBe('local:main');
    expect(defaultBaseKey(branches, null)).toBe('');
  });
});
