import { AppData } from '../../models';
import { createInitialData } from '../../storage/initial-data';
import {
  activateProject,
  addProject,
  findProject,
  moveProject,
  removeProject,
  setOpenWithoutGitUnasked,
  setProjectCollapsed,
  setExpandedFolders,
} from './projects';

function project(path: string) {
  return { path, tabs: [], activeTab: null };
}

function appData(paths: string[], activeProject: string | null = paths[0] ?? null): AppData {
  return { ...createInitialData(), projects: paths.map(project), activeProject };
}

function frozen(data: AppData): AppData {
  data.projects.forEach((item) => Object.freeze(item));
  Object.freeze(data.projects);
  return Object.freeze(data);
}

describe('findProject', () => {
  it('finds a project by any way of writing its path', () => {
    const { projects } = appData(['/code/a', 'C:\\Code\\B']);

    expect(findProject(projects, '/code/a/')?.path).toBe('/code/a');
    expect(findProject(projects, 'c:/code/b')?.path).toBe('C:\\Code\\B');
    expect(findProject(projects, '/code/A')).toBeNull();
  });
});

describe('addProject', () => {
  it('adds the folder with a normalized path and activates it', () => {
    const data = frozen(appData(['/code/a']));

    expect(addProject(data, '/code//b/')).toEqual(appData(['/code/a', '/code/b'], '/code/b'));
    expect(addProject(data, 'c:/code/b')?.activeProject).toBe('C:\\code\\b');
    expect(data).toEqual(appData(['/code/a']));
  });

  it('activates the project that is already there instead of repeating it', () => {
    const linux = frozen(appData(['/code/a', '/code/b']));
    const windows = frozen(appData(['C:\\code\\a', 'C:\\code\\b']));

    expect(addProject(linux, '/code/b/')).toEqual(appData(['/code/a', '/code/b'], '/code/b'));
    expect(addProject(windows, 'c:/Code/B')?.projects).toHaveLength(2);
    expect(addProject(windows, 'c:/Code/B')?.activeProject).toBe('C:\\code\\b');
    expect(addProject(linux, '/code/a')).toEqual(linux);
  });

  it('rejects what is not an absolute path', () => {
    for (const path of ['', '  ', 'code/a']) {
      expect(addProject(appData([]), path)).toBeNull();
    }
  });
});

describe('setOpenWithoutGitUnasked', () => {
  it('saves whether opening without Git is asked without touching the input', () => {
    const data = frozen(appData(['/code/a']));
    const unasked = setOpenWithoutGitUnasked(data, true);

    expect(unasked.openWithoutGitUnasked).toBe(true);
    expect(setOpenWithoutGitUnasked(unasked, false).openWithoutGitUnasked).toBe(false);
    expect(data).toEqual(appData(['/code/a']));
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
});

describe('activateProject', () => {
  it('activates a project without touching the input', () => {
    const data = frozen(appData(['/code/a', '/code/b']));

    expect(activateProject(data, '/code/b/')?.activeProject).toBe('/code/b');
    expect(data.activeProject).toBe('/code/a');
  });

  it('rejects a project that is not there', () => {
    expect(activateProject(appData(['/code/a']), '/code/b')).toBeNull();
  });
});


describe('setProjectCollapsed', () => {
  const data = addProject(createInitialData(), '/code/a')!;

  it('collapses and expands a project without changing the input', () => {
    const collapsed = setProjectCollapsed(data, '/code/a', true)!;

    expect(collapsed.projects[0].collapsed).toBe(true);
    expect(setProjectCollapsed(collapsed, '/code/a', false)?.projects[0].collapsed).toBe(false);
    expect(data.projects[0].collapsed).toBeUndefined();
  });

  it('rejects a project that is not open', () => {
    expect(setProjectCollapsed(data, '/code/b', true)).toBeNull();
  });
});

describe('moveProject', () => {
  const data = ['/code/a', '/code/b', '/code/c'].reduce(
    (result, path) => addProject(result, path)!,
    createInitialData(),
  );
  const paths = (value: typeof data) => value.projects.map((project) => project.path);

  it('moves a project keeping the active one and the input', () => {
    const moved = moveProject(data, '/code/c', 0)!;

    expect(paths(moved)).toEqual(['/code/c', '/code/a', '/code/b']);
    expect(moved.activeProject).toBe('/code/c');
    expect(paths(data)).toEqual(['/code/a', '/code/b', '/code/c']);
  });

  it('rejects a project that is not open, a position out of range and the same position', () => {
    expect(moveProject(data, '/code/x', 0)).toBeNull();
    expect(moveProject(data, '/code/a', -1)).toBeNull();
    expect(moveProject(data, '/code/a', 3)).toBeNull();
    expect(moveProject(data, '/code/a', 0)).toBeNull();
  });
});

describe('setExpandedFolders', () => {
  const data = addProject(createInitialData(), '/a')!;

  it('keeps the open folders of a project, only those inside it', () => {
    const next = setExpandedFolders(data, '/a', ['/a/src', '/b', '/a']);

    expect(next?.projects[0].expanded).toEqual(['/a/src']);
    expect(data.projects[0].expanded).toBeUndefined();
  });

  it('changes nothing for a project that is not there', () => {
    expect(setExpandedFolders(data, '/b', [])).toBeNull();
  });
});
