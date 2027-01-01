import { AppData, Project } from '../../models';
import { createInitialData } from '../../storage/initial-data';
import { movePaths, movedPath } from './moved-paths';

function appData(project: Partial<Project> = {}, rest: Partial<AppData> = {}): AppData {
  const first: Project = { path: '/code/a', tabs: [], activeTab: null, ...project };
  return { ...createInitialData(), projects: [first], activeProject: '/code/a', ...rest };
}

describe('movedPath', () => {
  it('changes the path and what is inside it', () => {
    expect(movedPath('/code/a/src', '/code/a/src', '/code/a/lib/src')).toBe('/code/a/lib/src');
    expect(movedPath('/code/a/src/b/c.ts', '/code/a/src', '/code/a/lib')).toBe('/code/a/lib/b/c.ts');
  });

  it('does not mistake a folder for one that starts the same way', () => {
    expect(movedPath('/code/a/src/app-2/c.ts', '/code/a/src/app', '/code/a/lib')).toBeNull();
    expect(movedPath('id-1', '/code/a/src', '/code/a/lib')).toBeNull();
  });

  it('works with Windows paths', () => {
    expect(movedPath('C:\\code\\Src\\a.ts', 'c:/code/src', 'C:\\code\\lib')).toBe(
      'C:\\code\\lib\\a.ts',
    );
  });
});

describe('movePaths', () => {
  const terminal = { kind: 'terminal' as const, id: 't', cwd: '/code/a/src' };

  it('keeps the place of the tabs, the active one and the unfolded folders', () => {
    const data = appData(
      {
        tabs: ['/code/a/src/app/x.ts', terminal, '/code/a/src/app-2/y.ts'],
        activeTab: '/code/a/src/app/x.ts',
        expanded: ['/code/a/src', '/code/a/src/app', '/code/a/src/app/in', '/code/a/src/app-2'],
      },
      {
        codeFiles: ['/code/a/src/app/x.md', '/code/b/z.md'],
        newFiles: ['/code/a/src/app/n.md'],
      },
    );
    const before = JSON.stringify(data);

    const next = movePaths(data, '/code/a', '/code/a/src/app', '/code/a/app')!;

    expect(next.projects[0]).toEqual({
      path: '/code/a',
      tabs: ['/code/a/app/x.ts', terminal, '/code/a/src/app-2/y.ts'],
      activeTab: '/code/a/app/x.ts',
      expanded: ['/code/a/src', '/code/a/app', '/code/a/app/in', '/code/a/src/app-2'],
    });
    expect(next.codeFiles).toEqual(['/code/a/app/x.md', '/code/b/z.md']);
    expect(next.newFiles).toEqual(['/code/a/app/n.md']);
    expect(JSON.stringify(data)).toBe(before);
  });

  it('keeps each tab in its zone and as the active one there', () => {
    const data = appData({
      tabs: ['/code/a/1', '/code/a/2'],
      activeTab: '/code/a/2',
      zones: {
        direction: 'right',
        size: 50,
        first: { id: 'main', tabs: ['/code/a/1'], active: '/code/a/1' },
        second: { id: 'side', tabs: ['/code/a/2'], active: '/code/a/2' },
      },
    });

    const next = movePaths(data, '/code/a', '/code/a/2', '/code/a/src/2')!;

    expect(next.projects[0].zones!.second).toEqual({
      id: 'side',
      tabs: ['/code/a/src/2'],
      active: '/code/a/src/2',
    });
    expect(next.projects[0].zones!.first).toEqual(data.projects[0].zones!.first);
    expect(next.projects[0].activeTab).toBe('/code/a/src/2');
  });

  it('drops a tab left at the destination by a file that was already gone', () => {
    const data = appData({ tabs: ['/code/a/1', '/code/a/2'], activeTab: '/code/a/2' });

    const next = movePaths(data, '/code/a', '/code/a/1', '/code/a/2')!;

    expect(next.projects[0].tabs).toEqual(['/code/a/2']);
    expect(next.projects[0].activeTab).toBe('/code/a/2');
  });

  it('changes only the project where the entry moves', () => {
    const data = appData({ tabs: ['/code/a/src/1'] });
    const other: Project = { path: '/code', tabs: ['/code/a/src/1'], activeTab: null };
    data.projects.push(other);

    const next = movePaths(data, '/code/a', '/code/a/src', '/code/a/lib')!;

    expect(next.projects[1]).toBe(other);
  });

  it('rejects an unknown project, paths outside it and moves that make no sense', () => {
    const data = appData();

    expect(movePaths(data, '/code/b', '/code/b/1', '/code/b/2')).toBeNull();
    expect(movePaths(data, '/code/a', '/code/a', '/code/a/2')).toBeNull();
    expect(movePaths(data, '/code/a', '/code/a/1', '/code/b/1')).toBeNull();
    expect(movePaths(data, '/code/a', '/code/a/1', '/code/a/1')).toBeNull();
    expect(movePaths(data, '/code/a', '/code/a/1', '/code/a/1/2')).toBeNull();
  });

  it('renames what only changes its case on Windows', () => {
    const data = appData();
    data.projects = [{ path: 'C:\\a', tabs: ['C:\\a\\docs\\x.ts'], activeTab: 'C:\\a\\docs\\x.ts' }];

    const next = movePaths(data, 'C:\\a', 'C:\\a\\docs', 'C:\\a\\Docs')!;

    expect(next.projects[0].tabs).toEqual(['C:\\a\\Docs\\x.ts']);
    expect(next.projects[0].activeTab).toBe('C:\\a\\Docs\\x.ts');
  });
});
