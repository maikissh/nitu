import { AppData } from '../../models';
import { createInitialData } from '../../storage/initial-data';
import {
  activateTab,
  activateTabNumber,
  activateZone,
  activeFile,
  activeTerminal,
  agentToSendTo,
  activeDiff,
  closeTab,
  diffTab,
  endAgentTab,
  fileTabs,
  findTerminal,
  hasTab,
  moveTabToZone,
  openDiffTab,
  openTab,
  openTabBehind,
  openTerminalTab,
  resizeZoneBorder,
  setTerminalFolder,
  splitWithTab,
  splitWithTerminal,
  tabKey,
  updateAgentTab,
  useAgentTab,
} from './tabs';
import { movePaths } from '../folders/moved-paths';
import { zonesOf } from './zones';

function appData(tabs: string[] = [], activeTab: string | null = tabs[0] ?? null): AppData {
  const project = { path: '/code/a', tabs, activeTab };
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

const agent = (conversation = 'c-1') => ({ agent: 'claude' as const, conversation });

function withTerminals(): AppData {
  const shell = openTerminalTab(appData(['/code/a/1']), '/code/a', 't', '/code/a')!;
  const first = openTerminalTab(shell, '/code/a', 'x', '/code/a', agent())!;
  return openTerminalTab(first, '/code/a', 'y', '/code/a', agent('c-2'))!;
}

describe('openTerminalTab', () => {
  it('adds the terminal at the end, also next to files', () => {
    const data = withTerminals();

    expect(data.projects[0].tabs.map(tabKey)).toEqual(['/code/a/1', 't', 'x', 'y']);
    expect(data.projects[0].activeTab).toBe('y');
    expect(fileTabs(data.projects[0])).toEqual(['/code/a/1']);
  });

  it('rejects an id that is empty, repeated or a path, and a relative folder', () => {
    for (const id of ['', 't', '/code/a/1', '/x']) {
      expect(openTerminalTab(withTerminals(), '/code/a', id, '/code/a')).toBeNull();
    }
    expect(openTerminalTab(appData(), '/code/a', 't', 'src')).toBeNull();
    expect(openTerminalTab(appData(), '/code/b', 't', '/code/b')).toBeNull();
  });
});

describe('activeFile and activeTerminal', () => {
  it('say what kind of tab is active', () => {
    const terminal = withTerminals();
    const file = activateTab(terminal, '/code/a', '/code/a/1')!;

    expect(activeFile(terminal.projects[0])).toBeNull();
    expect(activeTerminal(terminal.projects[0])?.id).toBe('y');
    expect(activeFile(file.projects[0])).toBe('/code/a/1');
    expect(activeTerminal(file.projects[0])).toBeNull();
    expect(activeTerminal(appData().projects[0])).toBeNull();
  });
});

describe('setTerminalFolder', () => {
  it('saves a new full folder of a terminal only', () => {
    const data = frozen(withTerminals());

    expect(findTerminal(setTerminalFolder(data, '/code/a', 't', '/tmp')!.projects, '/code/a', 't')?.cwd).toBe('/tmp');
    expect(setTerminalFolder(data, '/code/a', 't', '/code/a')).toBeNull();
    expect(setTerminalFolder(data, '/code/a', 't', 'relative')).toBeNull();
    expect(setTerminalFolder(data, '/code/a', '/code/a/1', '/tmp')).toBeNull();
  });
});

describe('updateAgentTab', () => {
  it('changes an agent tab only when something is different', () => {
    const data = frozen(withTerminals());
    const updated = updateAgentTab(data, '/code/a', 'x', { hasMessages: true, title: 'Menú' })!;

    expect(findTerminal(updated.projects, '/code/a', 'x')).toMatchObject({
      conversation: 'c-1',
      hasMessages: true,
      title: 'Menú',
    });
    expect(updateAgentTab(data, '/code/a', 'x', agent())).toBeNull();
    expect(updateAgentTab(data, '/code/a', 't', { title: 'no' })).toBeNull();
  });
});

describe('endAgentTab', () => {
  it('turns the agent tab into a plain terminal in the same place', () => {
    const data = endAgentTab(frozen(withTerminals()), '/code/a', 'x')!;

    expect(data.projects[0].tabs[2]).toEqual({ kind: 'terminal', id: 'x', cwd: '/code/a' });
    expect(endAgentTab(data, '/code/a', 'x')).toBeNull();
  });
});

describe('useAgentTab and agentToSendTo', () => {
  const target = (data: AppData) => agentToSendTo(data.projects[0])?.id;

  it('sends to the last used agent, also after a restart without any used', () => {
    const data = withTerminals();
    const used = useAgentTab(frozen(data), '/code/a', 'x')!;

    expect(target(data)).toBe('y');
    expect(target(used)).toBe('x');
    expect(useAgentTab(used, '/code/a', 'x')).toBeNull();
    expect(useAgentTab(used, '/code/a', 't')).toBeNull();
    expect(agentToSendTo(appData(three).projects[0])).toBeNull();
  });

  it('goes back to the one used before when the last is closed', () => {
    const used = useAgentTab(useAgentTab(withTerminals(), '/code/a', 'x')!, '/code/a', 'y')!;
    const closed = closeTab(used, '/code/a', 'y')!;

    expect(target(closed)).toBe('x');
    expect(useAgentTab(closed, '/code/a', 'x')!.projects[0].recentAgents).toEqual(['x']);
  });
});

describe('tabs in zones', () => {
  const split = () => splitWithTerminal(withTerminals(), '/code/a', 'main', 'right', 'side', 'z')!;

  it('opens a terminal in the new zone and new files in the active one', () => {
    const data = split();
    const opened = openTab(data, '/code/a', '/code/a/2')!;

    expect(zonesOf(data.projects[0])[1]).toEqual({ id: 'side', tabs: ['z'], active: 'z' });
    expect(zonesOf(opened.projects[0])[1].tabs).toEqual(['z', '/code/a/2']);
    expect(splitWithTerminal(data, '/code/a', 'main', 'right', 'other', 't')).toBeNull();
  });

  it('numbers the tabs of the active zone only', () => {
    expect(activateTabNumber(split(), '/code/a', 2)).toBeNull();
    expect(activateZone(split(), '/code/a', 'main')!.projects[0].activeTab).toBe('y');
    expect(activateZone(split(), '/code/a', 'side')).toBeNull();
  });

  it('moves, splits and resizes through the data', () => {
    const moved = moveTabToZone(split(), '/code/a', 't', 'side', 0)!;
    const resized = resizeZoneBorder(moved, '/code/a', '', 70)!;
    const again = splitWithTab(resized, '/code/a', 'side', 'down', 'low', '/code/a/1')!;

    expect(zonesOf(moved.projects[0])[1].tabs).toEqual(['t', 'z']);
    expect(resized.projects[0].zones?.size).toBe(70);
    expect(zonesOf(again.projects[0]).map((zone) => zone.id)).toEqual(['main', 'side', 'low']);
    expect(resizeZoneBorder(withTerminals(), '/code/a', '', 70)).toBeNull();
    expect(moveTabToZone(split(), '/code/a', 'gone', 'side', 0)).toBeNull();
  });
});

describe('openTabBehind', () => {
  it('adds the tab without leaving the active one', () => {
    const data = openTabBehind(appData(['/code/a/x.ts']), '/code/a', '/code/a/y.ts');

    expect(tabsOf(data)).toEqual({
      tabs: ['/code/a/x.ts', '/code/a/y.ts'],
      activeTab: '/code/a/x.ts',
    });
  });

  it('shows the tab when there is no other one', () => {
    const data = openTabBehind(appData(), '/code/a', '/code/a/y.ts');

    expect(tabsOf(data)).toEqual({ tabs: ['/code/a/y.ts'], activeTab: '/code/a/y.ts' });
  });
});

describe('openDiffTab', () => {
  const opened = (data: AppData, name: string) => openDiffTab(data, '/code/a', `/code/a/${name}`)!;

  it('adds one tab, shows it and reuses it for another file', () => {
    const first = opened(frozen(appData(three)), '1');
    const second = opened(frozen(first), '2');

    expect(second.projects[0].tabs).toEqual([...three, { kind: 'diff', path: '/code/a/2' }]);
    expect(second.projects[0].activeTab).toBe('diff');
    expect(activeDiff(second.projects[0])?.path).toBe('/code/a/2');
    expect(activeFile(second.projects[0])).toBeNull();
    expect(fileTabs(second.projects[0])).toEqual(three);
    expect(hasTab(second.projects, '/code/a', '/code/a/2')).toBe(true);
  });

  it('keeps the previous name and rejects what is outside the project', () => {
    const data = openDiffTab(appData(), '/code/a', '/code/a/new', '/code/a/old')!;

    expect(diffTab(data.projects[0])).toEqual({
      kind: 'diff',
      path: '/code/a/new',
      previousPath: '/code/a/old',
    });
    expect(openDiffTab(appData(), '/code/a', '/code/b/x')).toBeNull();
    expect(openDiffTab(appData(), '/code/none', '/code/none/x')).toBeNull();
  });

  it('stays in its zone when it is moved to another and reused', () => {
    const data = opened(appData(three), '1');
    const split = splitWithTab(data, '/code/a', 'main', 'right', 'side', 'diff')!;
    const back = activateTab(split, '/code/a', '/code/a/1')!;
    const reused = opened(back, '2');

    expect(zonesOf(reused.projects[0]).map((zone) => zone.tabs)).toEqual([three, ['diff']]);
    expect(reused.projects[0].activeTab).toBe('diff');
  });

  it('follows its file when it is moved and closes like any tab', () => {
    const data = opened(appData(three), '1');
    const moved = movePaths(data, '/code/a', '/code/a/1', '/code/a/x/1')!;

    expect(diffTab(moved.projects[0])?.path).toBe('/code/a/x/1');
    expect(closeTab(moved, '/code/a', 'diff')!.projects[0].tabs).toEqual([
      '/code/a/x/1',
      '/code/a/2',
      '/code/a/3',
    ]);
  });

  it('does not take its key for a terminal', () => {
    expect(openTerminalTab(appData(), '/code/a', 'diff', '/code/a')).toBeNull();
  });
});
