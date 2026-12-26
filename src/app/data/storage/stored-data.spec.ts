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
