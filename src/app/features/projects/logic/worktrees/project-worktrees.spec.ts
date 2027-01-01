import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';

import { DataStore } from '../../../../data/data-store';
import { DraftsStore } from '../../../../data/store/drafts-store';
import { ProjectsStore } from '../../../../data/store/projects-store';
import { AppData, Project, Worktree } from '../../../../data/models';
import { joinWorktree, removeProject } from '../../../../data/projects/worktrees/worktrees';
import { createInitialData } from '../../../../data/storage/initial-data';
import { ProjectWorktrees } from './project-worktrees';

function project(path: string, worktreeOf?: string): Project {
  return { path, tabs: [], activeTab: null, ...(worktreeOf ? { worktreeOf } : {}) };
}

function worktree(path: string, changes: Partial<Worktree> = {}): Worktree {
  return {
    path,
    root: path,
    branch: path.slice(1),
    commit: 'abc1234',
    original: path === '/a',
    locked: null,
    missing: false,
    ...changes,
  };
}

describe('ProjectWorktrees', () => {
  const data = signal<AppData>(createInitialData());
  const drafts = new Set<string>();
  let listed: Worktree[] | Error | Promise<Worktree[]> = [];
  let folders: string[] = [];
  let lists = 0;

  function change(changed: AppData | null): Promise<boolean> {
    if (changed) {
      data.set(changed);
    }
    return Promise.resolve(changed !== null);
  }

  function open(projects: Project[], activeProject: string): void {
    data.set({ ...createInitialData(), projects, activeProject });
  }

  async function settle(): Promise<void> {
    for (let turn = 0; turn < 3; turn++) {
      TestBed.tick();
      await new Promise((resolve) => setTimeout(resolve));
    }
  }

  async function create(): Promise<ProjectWorktrees> {
    TestBed.configureTestingModule({
      providers: [
        { provide: ProjectsStore, useValue: { projects: computed(() => data().projects), joinWorktree: (original: string, path: string) =>
              change(joinWorktree(data(), original, path)), removeProject: (path: string) => change(removeProject(data(), path)) } },
{ provide: DataStore, useValue: { loadProblem: signal(null) } },
{ provide: DraftsStore, useValue: { hasProjectDrafts: (path: string) => drafts.has(path) } },
      ],
    });
    const worktrees = TestBed.inject(ProjectWorktrees);
    await settle();
    return worktrees;
  }

  function paths(): string[] {
    return data().projects.map(({ path }) => path);
  }

  beforeEach(() => {
    drafts.clear();
    listed = [worktree('/a'), worktree('/fix')];
    folders = ['/a', '/fix'];
    lists = 0;
    mockIPC((command, args) => {
      const { path } = args as { path: string };
      if (command === 'folder_exists') {
        return folders.includes(path);
      }
      if (command === 'git_branch') {
        return 'read';
      }
      lists++;
      if (listed instanceof Error) {
        throw listed;
      }
      return listed;
    });
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    vi.useRealTimers();
    vi.restoreAllMocks();
    clearMocks();
  });

  it('lists the worktrees of each project, open or not', async () => {
    open([project('/a')], '/a');

    const worktrees = await create();

    expect(worktrees.cards().get('/a')?.map(({ branch, open: opened }) => [branch, opened])).toEqual([
      ['a', true],
      ['fix', false],
    ]);
  });

  it('finds the card of a folder that is a worktree of a project in the list', async () => {
    open([project('/a')], '/a');
    const worktrees = await create();

    expect(await worktrees.findCard('/fix')).toEqual({ project: '/a', path: '/fix' });
    expect(await worktrees.findCard('/other')).toBeNull();
    expect(await worktrees.findCard('/a')).toBeNull();
  });

  it('finds no card when the original is not in the list or Git fails', async () => {
    open([project('/other')], '/other');
    const worktrees = await create();
    expect(await worktrees.findCard('/fix')).toBeNull();

    open([project('/a')], '/a');
    listed = new Error('index.lock');
    expect(await worktrees.findCard('/fix')).toBeNull();
  });

  it('joins a loose project to its original', async () => {
    open([project('/a'), project('/fix')], '/fix');

    await create();

    expect(data().projects[1].worktreeOf).toBe('/a');
  });

  it('removes a worktree that is gone and goes back to the original', async () => {
    open([project('/a'), project('/fix', '/a')], '/fix');
    listed = [worktree('/a')];
    folders = ['/a'];

    await create();

    expect(paths()).toEqual(['/a']);
    expect(data().activeProject).toBe('/a');
  });

  it('keeps a gone worktree with unsaved texts, as missing', async () => {
    open([project('/a'), project('/fix', '/a')], '/fix');
    listed = [worktree('/a'), worktree('/fix', { missing: true })];
    folders = ['/a'];
    drafts.add('/fix');

    const worktrees = await create();

    expect(paths()).toEqual(['/a', '/fix']);
    expect(worktrees.cards().get('/a')?.[1].missing).toBe(true);
  });

  it('removes nothing when Git fails or lists nothing, and keeps the last list', async () => {
    open([project('/a'), project('/fix', '/a')], '/fix');
    const worktrees = await create();
    folders = ['/a'];

    listed = new Error('index.lock');
    await worktrees.refresh();
    expect(worktrees.cards().get('/a')?.map(({ branch }) => branch)).toEqual(['a', 'fix']);

    listed = [];
    await worktrees.refresh();
    expect(paths()).toEqual(['/a', '/fix']);
  });

  it('does not read again while the previous reading is running', async () => {
    open([project('/a')], '/a');
    let answer: (value: Worktree[]) => void = () => undefined;
    listed = new Promise((resolve) => (answer = resolve));
    vi.spyOn(document, 'hasFocus').mockReturnValue(true);
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [{ provide: ProjectsStore, useValue: { projects: computed(() => data().projects) } },
{ provide: DataStore, useValue: { loadProblem: signal(null) } }],
    });

    TestBed.inject(ProjectWorktrees);
    TestBed.tick();
    await vi.advanceTimersByTimeAsync(6000);

    expect(lists).toBe(1);
    answer([]);
  });

  it('reads every two seconds only with the window focused', async () => {
    open([project('/a')], '/a');
    const focus = vi.spyOn(document, 'hasFocus').mockReturnValue(false);
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [{ provide: ProjectsStore, useValue: { projects: computed(() => data().projects) } },
{ provide: DataStore, useValue: { loadProblem: signal(null) } }],
    });
    TestBed.inject(ProjectWorktrees);
    TestBed.tick();
    await vi.advanceTimersByTimeAsync(4000);
    expect(lists).toBe(1);

    focus.mockReturnValue(true);
    await vi.advanceTimersByTimeAsync(4000);
    expect(lists).toBe(3);

    window.dispatchEvent(new Event('focus'));
    await vi.advanceTimersByTimeAsync(0);
    expect(lists).toBe(4);
  });
});
