import { AppData } from '../models';
import { createInitialData } from '../storage/initial-data';
import {
  activateProject,
  addProject,
  chooseProjectFolder,
  findProject,
  removeProject,
  setProjectExpanded,
} from './projects';

function project(path: string) {
  return { path, expanded: false, folder: null, tabs: [], activeTab: null };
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

describe('setProjectExpanded', () => {
  it('expands and collapses only that project', () => {
    const data = frozen(appData(['/code/a', '/code/b']));

    const expanded = setProjectExpanded(data, '/code/b', true)!;

    expect(expanded.projects.map((item) => item.expanded)).toEqual([false, true]);
    expect(expanded.activeProject).toBe('/code/a');
    expect(setProjectExpanded(expanded, '/code/b', false)).toEqual(data);
    expect(data).toEqual(appData(['/code/a', '/code/b']));
  });

  it('rejects a project that is not there', () => {
    expect(setProjectExpanded(appData([]), '/code/a', true)).toBeNull();
  });
});

describe('chooseProjectFolder', () => {
  it('chooses a subfolder and activates its project', () => {
    const data = frozen(appData(['/code/a', '/code/b']));

    const chosen = chooseProjectFolder(data, '/code/b', '/code/b/src/')!;

    expect(chosen.projects[1].folder).toBe('/code/b/src');
    expect(chosen.activeProject).toBe('/code/b');
    expect(data).toEqual(appData(['/code/a', '/code/b']));
  });

  it('chooses a Windows subfolder', () => {
    const data = appData(['C:\\code\\a']);

    expect(chooseProjectFolder(data, 'c:/code/a', 'c:/code/a/src')?.projects[0].folder).toBe(
      'C:\\code\\a\\src',
    );
  });

  it('shows the whole project again', () => {
    const chosen = chooseProjectFolder(appData(['/code/a']), '/code/a', '/code/a/src')!;

    expect(chooseProjectFolder(chosen, '/code/a', null)?.projects[0].folder).toBeNull();
    expect(chooseProjectFolder(chosen, '/code/a', '/code/a/')?.projects[0].folder).toBeNull();
  });

  it('rejects a project that is not there or a folder outside it', () => {
    const data = appData(['/code/a']);

    expect(chooseProjectFolder(data, '/code/b', null)).toBeNull();
    expect(chooseProjectFolder(data, '/code/a', '/code/other')).toBeNull();
    expect(chooseProjectFolder(data, '/code/a', '')).toBeNull();
  });
});
