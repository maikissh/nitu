import { createInitialData } from './initial-data';
import { isEveryTabRead, parseStoredData } from './stored-data';

describe('createInitialData', () => {
  it('starts with the dark theme', () => {
    expect(createInitialData()).toEqual({
      version: 1,
      theme: 'dark',
      panelWidths: { projects: 22, files: 22 },
      projects: [],
      activeProject: null,
    });
  });
});

describe('parseStoredData', () => {
  it('reads the changed shortcuts for its system and drops the ones that do not work', () => {
    const shortcuts = { save: ['Alt', 'S'], 'go-to-tab': ['Ctrl', 'number'], 'close-tab': ['Ctrl', 'C'] };

    expect(parseStoredData({ version: 1, shortcuts }, 'linux')?.shortcuts).toEqual({ save: ['Alt', 'S'] });
    expect(parseStoredData({ version: 1, shortcuts }, 'windows')?.shortcuts).toEqual({ save: ['Alt', 'S'] });
    expect(parseStoredData({ version: 1, shortcuts: {} }, 'linux')).toEqual(createInitialData());
  });

  const project = (path: string) => ({
    path,
    tabs: [] as string[],
    activeTab: null as string | null,
  });

  it('keeps valid data', () => {
    const data = {
      version: 1,
      theme: 'system',
      panelWidths: { projects: 18, files: 30.5 },
      projects: [
        { path: '/code/a', tabs: [], activeTab: null },
        project('C:\\code\\b'),
      ],
      activeProject: 'C:\\code\\b',
    };

    expect(parseStoredData(data)).toEqual(data);
  });

  it('still accepts the data of phase 1', () => {
    expect(parseStoredData({ version: 1, theme: 'light' })).toEqual({
      ...createInitialData(),
      theme: 'light',
    });
  });

  it('keeps the tabs of each project and accepts projects without them', () => {
    const stored = [
      { path: '/code/a', folder: null },
      { ...project('/code/b'), tabs: ['/code/b/1', '/code/b/2'], activeTab: '/code/b/2' },
      {
        ...project('/code/c'),
        tabs: [3, '/code/other/x', '/code/c/1', '/code/c//1'],
        activeTab: '/code/c/gone',
      },
      { ...project('/code/d'), tabs: 'none', activeTab: '/code/d/1' },
    ];

    expect(parseStoredData({ version: 1, projects: stored })?.projects).toEqual([
      project('/code/a'),
      stored[1],
      { ...project('/code/c'), tabs: ['/code/c/1'], activeTab: '/code/c/1' },
      project('/code/d'),
    ]);
  });

  it('replaces invalid panel widths', () => {
    expect(parseStoredData({ version: 1, panelWidths: { projects: 90, files: 30 } })).toEqual({
      ...createInitialData(),
      panelWidths: { projects: 22, files: 30 },
    });
    expect(parseStoredData({ version: 1, panelWidths: 'wide' })).toEqual(createInitialData());
  });

  it('drops invalid and repeated projects', () => {
    const projects = [
      null,
      'text',
      {},
      { path: 3 },
      { path: 'relative' },
      { path: '/code/a/', folder: '/code/other' },
      { path: '/code/a', expanded: true },
      project('C:\\code\\b'),
      project('c:/Code/B'),
    ];

    expect(parseStoredData({ version: 1, projects })?.projects).toEqual([
      project('/code/a'),
      project('C:\\code\\b'),
    ]);
    expect(parseStoredData({ version: 1, projects: 'none' })).toEqual(createInitialData());
  });

  it('activates the first project when the active one is not valid', () => {
    const projects = [project('/code/a'), project('/code/b')];

    for (const activeProject of [undefined, null, 3, '/code/c']) {
      const data = parseStoredData({ version: 1, projects, activeProject });
      expect(data?.activeProject).toBe('/code/a');
    }
    expect(parseStoredData({ version: 1, activeProject: '/code/a' })?.activeProject).toBeNull();
  });

  it('uses the initial value for a missing or unknown theme', () => {
    expect(parseStoredData({ version: 1 })).toEqual(createInitialData());
    expect(parseStoredData({ version: 1, theme: 'blue' })).toEqual(createInitialData());
  });

  it('drops unknown fields', () => {
    expect(parseStoredData({ version: 1, other: true })).toEqual(createInitialData());
  });

  it('rejects what is not a known version of the data', () => {
    for (const stored of [null, 'text', 3, [], {}, { version: '1' }, { version: 2 }]) {
      expect(parseStoredData(stored)).toBeNull();
    }
  });
});

describe('parseStoredData with the remove question', () => {
  it('reads the name and the pin of a terminal and whether closing a pinned one asks', () => {
    const tab = { kind: 'terminal', id: 't', cwd: '/p', name: 'server', pinned: true };
    const stored = {
      ...createInitialData(),
      closePinnedUnasked: true,
      projects: [{ path: '/p', tabs: [tab], activeTab: 't' }],
    };

    expect(parseStoredData(stored)?.projects[0].tabs).toEqual([tab]);
    expect(parseStoredData(stored)?.closePinnedUnasked).toBe(true);
  });

  it('brings back that it is no longer asked and drops what is not valid', () => {
    const data = createInitialData();

    expect(parseStoredData({ ...data, removeProjectUnasked: true })?.removeProjectUnasked).toBe(true);
    expect(parseStoredData({ ...data, removeProjectUnasked: 'yes' })).toEqual(data);
  });

  it('brings back that opening without Git is no longer asked and drops what is not a boolean', () => {
    const data = createInitialData();

    expect(parseStoredData({ ...data, openWithoutGitUnasked: true })?.openWithoutGitUnasked).toBe(true);
    for (const openWithoutGitUnasked of [false, 'yes', 1, null]) {
      expect(parseStoredData({ ...data, openWithoutGitUnasked })).toEqual(data);
    }
  });
});

describe('parseStoredData with the tray icon', () => {
  it.each(['logo-white', 'logo-green'])('brings back %s', (trayIcon) => {
    const data = { ...createInitialData(), trayIcon };

    expect(parseStoredData(data)).toEqual(data);
  });

  it('reads the white N saved before as the white logo', () => {
    expect(parseStoredData({ ...createInitialData(), trayIcon: 'n-white' })).toHaveProperty('trayIcon', 'logo-white');
  });

  it('leaves out the initial icon and what is not valid', () => {
    for (const trayIcon of ['normal', 'blue', '', null, 3]) {
      expect(parseStoredData({ ...createInitialData(), trayIcon })).not.toHaveProperty('trayIcon');
    }
  });
});

describe('parseStoredData with view settings', () => {
  const stored = (extra: object, project: object = {}) => ({
    version: 1,
    ...extra,
    projects: [{ path: '/a', tabs: [], ...project }],
  });

  it('brings back the zoom, the wheel option and the open folders', () => {
    const data = parseStoredData(
      stored({ zoom: 1.3, wheelZoom: true }, { expanded: ['/a/src', 4, '/b'] }),
    );

    expect(data).toMatchObject({ zoom: 1.3, wheelZoom: true });
    expect(data?.projects[0].expanded).toEqual(['/a/src']);
  });

  it('drops what is not valid', () => {
    const data = parseStoredData(stored({ zoom: 9.5, wheelZoom: 'yes' }, { expanded: 'src' }));

    expect(data?.zoom).toBeUndefined();
    expect(data?.wheelZoom).toBeUndefined();
    expect(data?.projects[0].expanded).toBeUndefined();
  });
});

describe('parseStoredData with motion and editor settings', () => {
  it('brings back what was saved', () => {
    const data = {
      ...createInitialData(),
      reduceMotion: true,
      editor: { fontSize: 18, lineWrapping: false, tabSize: 8 },
    };

    expect(parseStoredData(data)).toEqual(data);
  });

  it('drops what is not valid and keeps the rest', () => {
    const data = parseStoredData({
      version: 1,
      theme: 'light',
      reduceMotion: 'yes',
      editor: { fontSize: 15, lineWrapping: 0, tabSize: 2 },
    });

    expect(data).toEqual({ ...createInitialData(), theme: 'light', editor: { tabSize: 2 } });
  });

  it.each([
    'big',
    null,
    [],
    { fontSize: '18', lineWrapping: true, tabSize: 3 },
    { fontSize: 14, tabSize: null },
  ])('ignores the editor settings %j', (editor) => {
    expect(parseStoredData({ version: 1, reduceMotion: false, editor })).toEqual(createInitialData());
  });
});

describe('parseStoredData with spelling settings', () => {
  it('brings back what was saved', () => {
    const data = {
      ...createInitialData(),
      editor: { spellCheck: false, spellingLanguage: 'both', ownWords: ['Nitu', 'tauri'] },
    };

    expect(parseStoredData(data)).toEqual(data);
  });

  it('drops what is not valid and keeps the rest', () => {
    const data = parseStoredData({
      version: 1,
      editor: { spellCheck: 'no', spellingLanguage: 'fr', ownWords: [' Nitu ', 'NITU', '', 3] },
    });

    expect(data).toEqual({ ...createInitialData(), editor: { ownWords: ['Nitu'] } });
  });

  it.each([{ spellCheck: true }, { spellingLanguage: null }, { ownWords: 'Nitu' }, { ownWords: [' '] }])(
    'ignores the editor settings %j',
    (editor) => {
      expect(parseStoredData({ version: 1, editor })).toEqual(createInitialData());
    },
  );
});

describe('parseStoredData with terminal settings', () => {
  it('brings back what was saved', () => {
    const data = { ...createInitialData(), terminal: { font: 'DejaVu Sans Mono', fontSize: 20 } };

    expect(parseStoredData(data)).toEqual(data);
  });

  it('drops what is not valid and keeps the rest', () => {
    const data = parseStoredData({ version: 1, terminal: { font: 'Hack', fontSize: 15 } });

    expect(data).toEqual({ ...createInitialData(), terminal: { font: 'Hack' } });
  });

  it.each([
    'big',
    null,
    [],
    { font: '', fontSize: '18' },
    { font: '   ' },
    { font: 3 },
    { font: 'JetBrains Mono', fontSize: 14 },
  ])('ignores the terminal settings %j', (terminal) => {
    expect(parseStoredData({ version: 1, terminal })).toEqual(createInitialData());
  });
});

describe('parseStoredData with terminals and agents', () => {
  const shell = { kind: 'terminal', id: 't', cwd: '/a' };
  const claude = {
    kind: 'terminal',
    id: 'c',
    cwd: '/a/src',
    agent: 'claude',
    conversation: '1b4e-28ba',
    hasMessages: true,
    title: 'Menú',
  };
  const full = {
    version: 1,
    theme: 'dark',
    panelWidths: { projects: 22, files: 22 },
    agents: { claude: { args: '--verbose' }, opencode: { hidden: true } },
    agentsChosen: true,
    alerts: { sound: false },
    projects: [
      {
        path: '/a',
        tabs: ['/a/1', shell, claude],
        activeTab: 't',
        zones: {
          direction: 'down',
          size: 40,
          first: { id: 'main', tabs: ['/a/1', 'c'], active: 'c' },
          second: { id: 'low', tabs: ['t'], active: 't' },
        },
        recentAgents: ['c'],
      },
    ],
    activeProject: '/a',
  };

  it('brings back everything that was saved', () => {
    const data = parseStoredData(full);

    expect(data).toEqual(full);
    expect(isEveryTabRead(full, data!)).toBe(true);
  });

  it('drops the old conversation history without losing anything else', () => {
    const old = { ...full, projects: [{ ...full.projects[0], history: [claude] }] };

    expect(parseStoredData(old)).toEqual(full);
  });

  it('drops badly formed terminals and says that not every tab was read', () => {
    const bad = [
      { kind: 'terminal', id: '', cwd: '/a' },
      { kind: 'terminal', id: 3, cwd: '/a' },
      { kind: 'terminal', id: '/a/x', cwd: '/a' },
      { kind: 'terminal', id: 'r', cwd: 'relative' },
      { kind: 'browser', id: 'b', cwd: '/a' },
      { ...shell },
      null,
    ];
    const stored = { version: 1, projects: [{ path: '/a', tabs: [shell, ...bad, '/a/1'] }] };
    const data = parseStoredData(stored)!;

    expect(data.projects[0].tabs).toEqual([shell, '/a/1']);
    expect(data.projects[0].activeTab).toBe('t');
    expect(isEveryTabRead(stored, data)).toBe(false);
  });

  it('keeps as a plain terminal the one with an unknown agent or conversation', () => {
    const tabs = [
      { ...shell, id: '1', agent: 'other', conversation: 'x' },
      { ...shell, id: '2', agent: 'claude', conversation: '--settings x' },
      { ...shell, id: '3', agent: 'claude' },
    ];
    const data = parseStoredData({ version: 1, projects: [{ path: '/a', tabs }] });

    expect(data?.projects[0].tabs).toEqual(['1', '2', '3'].map((id) => ({ ...shell, id })));
  });

  it('reads without a conversation an agent that cannot choose its id', () => {
    const tabs = [
      { ...shell, agent: 'codex' },
      { ...shell, id: 'g', agent: 'gemini' },
    ];
    const data = parseStoredData({ version: 1, projects: [{ path: '/a', tabs }] });

    expect(data?.projects[0].tabs).toEqual(tabs);
  });

  it('drops invalid settings of agents and alerts', () => {
    const data = parseStoredData({
      version: 1,
      agents: { claude: { hidden: 'yes', args: '--resume x' }, unknown: { hidden: true }, opencode: 3 },
      agentsChosen: 1,
      alerts: { sound: 'no', notification: true },
      projects: [{ path: '/a', tabs: [shell], zones: 'no', recentAgents: [3, 't', 'gone'] }],
    });

    expect(data).not.toHaveProperty('agents');
    expect(data).not.toHaveProperty('agentsChosen');
    expect(data).not.toHaveProperty('alerts');
    expect(data?.projects[0]).toEqual({ path: '/a', tabs: [shell], activeTab: 't' });
  });
});

describe('parseStoredData with notification settings', () => {
  const read = (alerts: unknown) => parseStoredData({ ...createInitialData(), alerts })!.alerts;

  it('reads every choice', () => {
    const alerts = {
      sound: false,
      volume: 75,
      sameSound: true,
      doneSound: 'bell',
      askingSound: 'none',
      doneNotification: false,
      askingNotification: false,
    };

    expect(read(alerts)).toEqual(alerts);
  });

  it('keeps off what was turned off before there were choices', () => {
    expect(read({ sound: false, notification: false })).toEqual({ sound: false, notification: false });
  });

  it('drops an invalid value without losing the rest', () => {
    const alerts = {
      sound: 0,
      volume: 33,
      sameSound: 'yes',
      doneSound: 'horn',
      askingSound: 'drop',
      doneNotification: null,
      askingNotification: false,
    };

    expect(read(alerts)).toEqual({ askingSound: 'drop', askingNotification: false });
  });
});

describe('parseStoredData with project colors and icons', () => {
  const read = (project: Record<string, unknown>) =>
    parseStoredData({ ...createInitialData(), projects: [{ path: '/code/web', tabs: [], ...project }] })!.projects[0];

  it('reads the color and the icon of a project', () => {
    expect(read({ color: 'magenta', icon: 'database' })).toMatchObject({ color: 'magenta', icon: 'database' });
  });

  it.each([
    { color: 'brown', icon: 'house' },
    { color: '#ff0000', icon: 3 },
    { color: null, icon: 'folder' },
  ])('drops %o and keeps the project', (project) => {
    const stored = read(project);

    expect(stored.path).toBe('/code/web');
    expect(stored).not.toHaveProperty('color');
    expect(stored).not.toHaveProperty('icon');
  });

  it('keeps the valid value when the other one is unknown', () => {
    expect(read({ color: 'blue', icon: 'nope' })).toMatchObject({ color: 'blue' });
    expect(read({ color: 'nope', icon: 'book' })).toMatchObject({ icon: 'book' });
  });
});

describe('parseStoredData with a diff tab', () => {
  const stored = (tabs: unknown[], activeTab: string) => ({
    version: 1,
    theme: 'dark',
    panelWidths: { projects: 22, files: 22 },
    projects: [{ path: '/code/a', tabs, activeTab }],
    activeProject: '/code/a',
  });
  const diff = { kind: 'diff', path: '/code/a/new', previousPath: '/code/a/old' };

  it('reads it back, also in its zone', () => {
    const data = stored(['/code/a/1', diff], 'diff');
    const zoned = {
      ...data,
      projects: [
        {
          ...data.projects[0],
          zones: {
            direction: 'right',
            size: 50,
            first: { id: 'main', tabs: ['/code/a/1'], active: '/code/a/1' },
            second: { id: 'side', tabs: ['diff'], active: 'diff' },
          },
        },
      ],
    };

    expect(parseStoredData(data)).toEqual(data);
    expect(parseStoredData(zoned)).toEqual(zoned);
    expect(isEveryTabRead(data, parseStoredData(data)!)).toBe(true);
  });

  it('keeps only one and drops the ones outside the project', () => {
    const tabs = (...saved: unknown[]) =>
      parseStoredData(stored(saved, 'diff'))!.projects[0].tabs;

    expect(tabs(diff, { kind: 'diff', path: '/code/a/other' })).toEqual([diff]);
    expect(tabs({ kind: 'diff', path: '/elsewhere' }, { kind: 'diff' })).toEqual([]);
  });
});

describe('parseStoredData with the shell of a terminal', () => {
  const read = (extra: object) =>
    parseStoredData({
      version: 1,
      projects: [{ path: '/code/a', tabs: [{ kind: 'terminal', id: 't', cwd: '/code/a', ...extra }] }],
    })!.projects[0].tabs[0];

  it('keeps CMD', () => {
    expect(read({ shell: 'cmd' })).toEqual({ kind: 'terminal', id: 't', cwd: '/code/a', shell: 'cmd' });
  });

  it.each([{}, { shell: 'bash' }, { shell: 7 }, { shell: null }, { shell: '' }])(
    'reads %o as a terminal of the usual shell',
    (extra) => {
      expect(read(extra)).toEqual({ kind: 'terminal', id: 't', cwd: '/code/a' });
    },
  );
});
