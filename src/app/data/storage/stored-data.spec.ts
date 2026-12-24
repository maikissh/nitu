import { createInitialData } from './initial-data';
import { parseStoredData } from './stored-data';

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
    expanded: false,
    folder: null,
    tabs: [] as string[],
    activeTab: null as string | null,
  });

  it('keeps valid data', () => {
    const data = {
      version: 1,
      theme: 'system',
      panelWidths: { projects: 18, files: 30.5 },
      projects: [
        { path: '/code/a', expanded: true, folder: '/code/a/src', tabs: [], activeTab: null },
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
      { path: '/code/a', expanded: false, folder: null },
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
      { path: '/code/a/', expanded: 'yes', folder: '/code/other' },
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
