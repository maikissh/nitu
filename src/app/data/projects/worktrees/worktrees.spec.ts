import { AppData, Project } from '../../models';
import { createInitialData } from '../../storage/initial-data';
import { parseStoredData } from '../../storage/stored-data';
import { originalProject } from './original-project';
import {
  joinWorktree,
  moveProject,
  openWorktree,
  removeProject,
  worktreesOf,
} from './worktrees';

function project(path: string, rest: Partial<Project> = {}): Project {
  return { path, tabs: [], activeTab: null, ...rest };
}

function worktree(path: string, worktreeOf: string, rest: Partial<Project> = {}): Project {
  return project(path, { worktreeOf, ...rest });
}

function appData(paths: string[], activeProject: string | null = paths[0] ?? null): AppData {
  return { ...createInitialData(), projects: paths.map((path) => project(path)), activeProject };
}

function withProjects(projects: Project[], activeProject = projects[0].path): AppData {
  return { ...createInitialData(), projects, activeProject };
}

function frozen(data: AppData): AppData {
  data.projects.forEach((item) => Object.freeze(item));
  Object.freeze(data.projects);
  return Object.freeze(data);
}

const terminal = { kind: 'terminal' as const, id: 't', cwd: '/code/a-fix' };

describe('originalProject', () => {
  const { projects } = withProjects([project('/code/a'), worktree('/code/a-fix', '/code/a')]);

  it('gives the original of a worktree and the project itself otherwise', () => {
    expect(originalProject(projects, '/code/a-fix/')?.path).toBe('/code/a');
    expect(originalProject(projects, '/code/a')?.path).toBe('/code/a');
    expect(originalProject(projects, '/code/b')).toBeNull();
  });
});

describe('worktreesOf', () => {
  it('lists the worktrees of a project, however its path is written', () => {
    const { projects } = withProjects([
      project('C:\\code\\a'),
      worktree('C:\\code\\a-fix', 'C:\\code\\a'),
      project('C:\\code\\b'),
    ]);

    expect(worktreesOf(projects, 'c:/Code/A').map(({ path }) => path)).toEqual(['C:\\code\\a-fix']);
    expect(worktreesOf(projects, 'C:\\code\\b')).toEqual([]);
  });
});

describe('openWorktree', () => {
  it('adds it under its original and activates it without touching the input', () => {
    const data = frozen(appData(['/code/a']));
    const opened = openWorktree(data, '/code/a/', '/code//a-fix/')!;

    expect(opened.projects[1]).toEqual(worktree('/code/a-fix', '/code/a'));
    expect(opened.activeProject).toBe('/code/a-fix');
    expect(data).toEqual(appData(['/code/a']));
  });

  it('hangs from the original when asked from another worktree', () => {
    const data = openWorktree(appData(['/code/a']), '/code/a', '/code/a-fix')!;

    expect(openWorktree(data, '/code/a-fix', '/code/a-new')?.projects[2].worktreeOf).toBe('/code/a');
  });

  it('only activates what is already open', () => {
    const data = withProjects([project('/code/a'), worktree('/code/a-fix', '/code/a')]);

    expect(openWorktree(data, '/code/a', '/code/a-fix/')).toEqual({
      ...data,
      activeProject: '/code/a-fix',
    });
    expect(openWorktree({ ...data, activeProject: '/code/a-fix' }, '/code/a', '/code/a')).toEqual(data);
  });

  it('joins a loose project before activating it', () => {
    const opened = openWorktree(appData(['/code/a', '/code/a-fix']), '/code/a', '/code/a-fix')!;

    expect(opened.projects).toEqual([project('/code/a'), worktree('/code/a-fix', '/code/a')]);
    expect(opened.activeProject).toBe('/code/a-fix');
  });

  it('rejects an unknown original and what is not an absolute path', () => {
    expect(openWorktree(appData(['/code/a']), '/code/b', '/code/b-fix')).toBeNull();
    expect(openWorktree(appData(['/code/a']), '/code/a', 'a-fix')).toBeNull();
  });
});

describe('joinWorktree', () => {
  it('keeps the tabs and drops the settings that are now those of the original', () => {
    const own = {
      tabs: ['/code/a-fix/x', terminal],
      activeTab: 't',
      expanded: ['/code/a-fix/src'],
      recentAgents: ['t'],
      zones: {
        direction: 'right' as const,
        size: 50,
        first: { id: 'main', tabs: ['/code/a-fix/x'], active: '/code/a-fix/x' },
        second: { id: 'side', tabs: ['t'], active: 't' },
      },
    };
    const shared = {
      name: 'Fix',
      color: 'red' as const,
      icon: 'book' as const,
      collapsed: true,
      checkErrors: true,
      issueBoard: { id: 'i', title: 'b', todo: '1', doing: '2', done: '3' },
    };
    const data = frozen(
      withProjects([project('/code/a-fix', { ...own, ...shared }), project('/code/a')]),
    );

    expect(joinWorktree(data, '/code/a', '/code/a-fix')).toEqual({
      ...data,
      projects: [worktree('/code/a-fix', '/code/a', own), project('/code/a')],
    });
    expect(data.projects[0].worktreeOf).toBeUndefined();
  });

  it('takes along the worktrees that hung from the loose project', () => {
    const data = withProjects([
      project('/code/a-fix'),
      worktree('/code/a-new', '/code/a-fix'),
      project('/code/a'),
    ]);

    expect(joinWorktree(data, '/code/a', '/code/a-fix')?.projects.slice(0, 2)).toEqual([
      worktree('/code/a-fix', '/code/a'),
      worktree('/code/a-new', '/code/a'),
    ]);
  });

  it('rejects what is not there, itself and what is already a worktree', () => {
    const data = withProjects([
      project('/code/a'),
      worktree('/code/a-fix', '/code/a'),
      project('/code/b'),
    ]);

    expect(joinWorktree(data, '/code/x', '/code/b')).toBeNull();
    expect(joinWorktree(data, '/code/a', '/code/x')).toBeNull();
    expect(joinWorktree(data, '/code/a', '/code/a')).toBeNull();
    expect(joinWorktree(data, '/code/a-fix', '/code/a')).toBeNull();
    expect(joinWorktree(data, '/code/b', '/code/a-fix')).toBeNull();
  });
});

describe('moveProject', () => {
  const data = frozen(appData(['/code/a', '/code/b', '/code/c']));
  const paths = (value: AppData) => value.projects.map((item) => item.path);

  it('moves a project keeping the active one and the input', () => {
    const moved = moveProject(data, '/code/c', 0)!;

    expect(paths(moved)).toEqual(['/code/c', '/code/a', '/code/b']);
    expect(moved.activeProject).toBe('/code/a');
    expect(paths(data)).toEqual(['/code/a', '/code/b', '/code/c']);
  });

  it('counts whole projects and takes their worktrees along', () => {
    const family = frozen(
      withProjects([
        project('/code/a'),
        worktree('/code/b-fix', '/code/b'),
        project('/code/b'),
        worktree('/code/a-fix', '/code/a'),
        project('/code/c'),
      ]),
    );

    expect(paths(moveProject(family, '/code/a', 2)!)).toEqual([
      '/code/b',
      '/code/b-fix',
      '/code/c',
      '/code/a',
      '/code/a-fix',
    ]);
    expect(moveProject(family, '/code/a', 3)).toBeNull();
    expect(moveProject(family, '/code/a-fix', 1)).toBeNull();
  });

  it('rejects a project that is not open, a position out of range and the same position', () => {
    expect(moveProject(data, '/code/x', 0)).toBeNull();
    expect(moveProject(data, '/code/a', -1)).toBeNull();
    expect(moveProject(data, '/code/a', 3)).toBeNull();
    expect(moveProject(data, '/code/a', 0)).toBeNull();
  });
});

describe('removeProject', () => {
  const paths = ['/code/a', '/code/b', '/code/c'];

  it('activates the next one when the active one is removed', () => {
    const data = frozen(appData(paths, '/code/b'));

    expect(removeProject(data, '/code/b')).toEqual(appData(['/code/a', '/code/c'], '/code/c'));
    expect(data).toEqual(appData(paths, '/code/b'));
  });

  it('activates the previous one when the active one was the last', () => {
    expect(removeProject(appData(paths, '/code/c'), '/code/c')?.activeProject).toBe('/code/b');
  });

  it('keeps the active one when another is removed', () => {
    expect(removeProject(appData(paths, '/code/c'), '/code/a')?.activeProject).toBe('/code/c');
  });

  it('leaves no active project when there are none left', () => {
    expect(removeProject(appData(['C:\\code']), 'c:/code/')).toEqual(appData([]));
  });

  it('rejects a project that is not there', () => {
    expect(removeProject(appData(paths), '/code/d')).toBeNull();
  });

  const family = [
    project('/code/a'),
    project('/code/b'),
    worktree('/code/b-fix', '/code/b'),
    project('/code/c'),
    worktree('/code/b-new', '/code/b'),
  ];

  it('removes a project with all its worktrees and passes to the next project', () => {
    for (const active of ['/code/b', '/code/b-new']) {
      expect(removeProject(frozen(withProjects([...family], active)), '/code/b')).toEqual(
        appData(['/code/a', '/code/c'], '/code/c'),
      );
    }
  });

  it('passes to the previous project, never to a worktree that is left behind', () => {
    const data = withProjects(
      [project('/code/a'), worktree('/code/a-fix', '/code/a'), project('/code/b')],
      '/code/b',
    );

    expect(removeProject(data, '/code/b')?.activeProject).toBe('/code/a');
  });

  it('passes to the original when the active worktree is removed', () => {
    const next = removeProject(withProjects([...family], '/code/b-fix'), '/code/b-fix')!;

    expect(next.activeProject).toBe('/code/b');
    expect(next.projects).toHaveLength(4);
  });
});

describe('saved worktrees', () => {
  const reload = (data: unknown) => parseStoredData(JSON.parse(JSON.stringify(data)), 'linux');

  it('come back as they were, whichever is listed first', () => {
    const data = withProjects(
      [
        worktree('/code/a-fix', '/code/a', {
          tabs: [{ ...terminal, agent: 'claude', conversation: '0b6f2f0e-1111-4222-8333-944455556666' }],
          activeTab: 't',
          recentAgents: ['t'],
        }),
        project('/code/a', { name: 'A', checkErrors: true }),
      ],
      '/code/a-fix',
    );

    expect(reload(data)).toEqual(data);
    expect(reload(reload(data))).toEqual(data);
  });

  it('stay loose when their original is not there', () => {
    const data = withProjects([
      worktree('/code/a-fix', '/code/gone', { name: 'Fix' }),
      project('/code/b', { worktreeOf: 3 as unknown as string }),
      worktree('/code/c', '/code/c'),
    ]);

    expect(reload(data)?.projects).toEqual([
      project('/code/a-fix', { name: 'Fix' }),
      project('/code/b'),
      project('/code/c'),
    ]);
  });
});
