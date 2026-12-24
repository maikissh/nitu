import { AppData } from '../models';
import { createInitialData } from '../storage/initial-data';
import { activateTab, activateTabNumber, closeTab, hasTab, openTab } from './tabs';

function appData(tabs: string[] = [], activeTab: string | null = tabs[0] ?? null): AppData {
  const project = { path: '/code/a', expanded: false, folder: null, tabs, activeTab };
  return { ...createInitialData(), projects: [project], activeProject: '/code/a' };
}

function tabsOf(data: AppData | null) {
  const { tabs, activeTab } = data!.projects[0];
  return { tabs, activeTab };
}

function frozen(data: AppData): AppData {
  data.projects.forEach((project) => {
    Object.freeze(project.tabs);
    Object.freeze(project);
  });
  Object.freeze(data.projects);
  return Object.freeze(data);
}

const three = ['/code/a/1', '/code/a/2', '/code/a/3'];

describe('openTab', () => {
  it('adds the file at the end and activates it', () => {
    const data = openTab(frozen(appData(['/code/a/1'])), '/code/a', '/code/a//src/2');

    expect(tabsOf(data)).toEqual({ tabs: ['/code/a/1', '/code/a/src/2'], activeTab: '/code/a/src/2' });
  });

  it('goes to the tab of a file already open', () => {
    const data = openTab(frozen(appData(three)), '/code/a/', '/code/a/3');

    expect(tabsOf(data)).toEqual({ tabs: three, activeTab: '/code/a/3' });
  });

  it('works with Windows paths written in another way', () => {
    const data = appData();
    data.projects[0].path = 'C:\\code';
    const opened = openTab(data, 'c:/CODE', 'C:\\code\\src\\a.ts')!;

    expect(tabsOf(openTab(opened, 'C:\\code', 'c:/code/SRC/a.ts'))).toEqual({
      tabs: ['C:\\code\\src\\a.ts'],
      activeTab: 'C:\\code\\src\\a.ts',
    });
  });

  it('rejects an unknown project and a file outside it', () => {
    expect(openTab(appData(), '/code/b', '/code/b/1')).toBeNull();
    expect(openTab(appData(), '/code/a', '/code/b/1')).toBeNull();
    expect(openTab(appData(), '/code/a', '/code/a')).toBeNull();
  });
});

describe('closeTab', () => {
  it('leaves no active tab after closing the only one', () => {
    const data = closeTab(frozen(appData(['/code/a/1'])), '/code/a', '/code/a/1');

    expect(tabsOf(data)).toEqual({ tabs: [], activeTab: null });
  });

  it('goes to the next tab after closing the active one', () => {
    const data = closeTab(frozen(appData(three, three[1])), '/code/a', three[1]);

    expect(tabsOf(data)).toEqual({ tabs: [three[0], three[2]], activeTab: three[2] });
  });

  it('goes to the previous tab when the active one was the last', () => {
    const data = closeTab(frozen(appData(three, three[2])), '/code/a', three[2]);

    expect(tabsOf(data).activeTab).toBe(three[1]);
  });

  it('keeps the active tab when another one is closed', () => {
    const data = closeTab(frozen(appData(three, three[2])), '/code/a', three[0]);

    expect(tabsOf(data).activeTab).toBe(three[2]);
  });

  it('rejects what is not an open tab', () => {
    expect(closeTab(appData(three), '/code/a', '/code/a/4')).toBeNull();
    expect(closeTab(appData(three), '/code/b', three[0])).toBeNull();
  });
});

describe('activateTab', () => {
  it('activates an open tab only', () => {
    expect(tabsOf(activateTab(frozen(appData(three)), '/code/a', three[2])).activeTab).toBe(three[2]);
    expect(activateTab(appData(three), '/code/a', '/code/a/4')).toBeNull();
    expect(activateTab(appData(three), '/code/b', three[0])).toBeNull();
  });
});

describe('activateTabNumber', () => {
  const nine = Array.from({ length: 10 }, (_, index) => `/code/a/${index + 1}`);

  it('goes to the tab in that position, also the ninth', () => {
    expect(tabsOf(activateTabNumber(appData(nine), '/code/a', 2)).activeTab).toBe('/code/a/2');
    expect(tabsOf(activateTabNumber(appData(nine), '/code/a', 9)).activeTab).toBe('/code/a/9');
  });

  it('rejects a position without a tab', () => {
    for (const number of [0, -1, 4, 9]) {
      expect(activateTabNumber(appData(three), '/code/a', number)).toBeNull();
    }
    expect(activateTabNumber(appData(three), '/code/b', 1)).toBeNull();
  });
});

describe('hasTab', () => {
  it('says whether a project has the file open', () => {
    const { projects } = appData(three);

    expect(hasTab(projects, '/code/a', '/code/a//2')).toBe(true);
    expect(hasTab(projects, '/code/a', '/code/a/4')).toBe(false);
    expect(hasTab(projects, '/code/b', '/code/a/2')).toBe(false);
  });
});
