import { changeFor, countChanges, formatChangeCount } from './git-changes';

describe('changeFor', () => {
  const changes = [
    { path: '/code/src/a.ts', kind: 'modified' as const },
    { path: '/code/docs', kind: 'new' as const },
  ];

  it('marks a changed file and the folders that hold it', () => {
    expect(changeFor(changes, '/code/src/a.ts')).toBe('modified');
    expect(changeFor(changes, '/code/src')).toBe('modified');
    expect(changeFor(changes, '/code/src/b.ts')).toBeNull();
  });

  it('marks a new folder and everything inside it as new', () => {
    expect(changeFor(changes, '/code/docs')).toBe('new');
    expect(changeFor(changes, '/code/docs/guide/a.md')).toBe('new');
  });

  it('compares Windows paths ignoring case and slashes', () => {
    const windows = [{ path: 'C:\\Code\\a.ts', kind: 'new' as const }];

    expect(changeFor(windows, 'c:/code/a.ts')).toBe('new');
    expect(changeFor(windows, 'C:\\Code')).toBe('new');
  });

  it('marks a folder as modified before new, and ignores what was deleted inside', () => {
    const mixed = [
      { path: '/code/src/a.ts', kind: 'modified' as const },
      { path: '/code/src/new.ts', kind: 'new' as const },
      { path: '/code/plan/old.md', kind: 'deleted' as const },
      { path: '/code/plan/next', kind: 'new' as const },
    ];

    expect(changeFor(mixed, '/code/src')).toBe('modified');
    expect(changeFor(mixed, '/code/plan')).toBe('new');
    expect(changeFor([mixed[2]], '/code/plan')).toBeNull();
  });
});

describe('countChanges', () => {
  it('counts each path inside the project once', () => {
    const changes = [
      { path: '/code/app/a.ts', kind: 'deleted' as const },
      { path: '/code/app/a.ts', kind: 'new' as const },
      { path: '/code/app/docs', kind: 'new' as const },
      { path: '/code/outside.ts', kind: 'modified' as const },
    ];

    expect(countChanges(changes, '/code/app')).toBe(2);
    expect(countChanges([], '/code/app')).toBe(0);
  });

  it('counts a new folder that holds the whole project', () => {
    expect(countChanges([{ path: 'C:\\Code', kind: 'new' }], 'c:\\code\\app')).toBe(1);
  });
});

describe('formatChangeCount', () => {
  it('writes nothing without changes and stops at 99', () => {
    expect(formatChangeCount(0)).toBe('');
    expect(formatChangeCount(99)).toBe('99');
    expect(formatChangeCount(100)).toBe('99+');
  });
});
