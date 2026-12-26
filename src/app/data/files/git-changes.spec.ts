import { changeFor } from './git-changes';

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
    expect(changeFor(windows, 'C:\\Code')).toBe('modified');
  });
});
