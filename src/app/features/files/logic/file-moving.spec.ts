import { TestBed } from '@angular/core/testing';
import { clearMocks, mockIPC, mockWindows } from '@tauri-apps/api/mocks';

import { DataStore } from '../../../data/data-store';
import { ProjectsStore } from '../../../data/store/projects-store';
import { TabsStore } from '../../../data/store/tabs-store';
import { fileTabs } from '../../../data/projects/workspace/tabs';
import { FileMoving, MOVE_NOTICE_MS } from './file-moving';

describe('FileMoving', () => {
  let store: DataStore;
  let projectsStore: ProjectsStore;
  let tabsStore: TabsStore;
  let moving: FileMoving;
  let refusal: string | null;
  let calls: unknown[];

  beforeEach(async () => {
    refusal = null;
    calls = [];
    mockWindows('main');
    mockIPC(
      async (command, args) => {
        if (command === 'read_drafts') {
          return { drafts: [], damaged: [] };
        }
        if (command === 'read_data_file') {
          return { kind: 'missing' };
        }
        if (command === 'move_entry') {
          if (refusal) {
            throw refusal;
          }
          calls.push(args);
          const { path, folder } = args as { path: string; folder: string };
          return `${folder}/${path.slice(path.lastIndexOf('/') + 1)}`;
        }
        if (command === 'rename_entry') {
          const { path, name } = args as { path: string; name: string };
          return `${path.slice(0, path.lastIndexOf('/'))}/${name}`;
        }
        return null;
      },
      { shouldMockEvents: true },
    );
    store = TestBed.inject(DataStore);
    projectsStore = TestBed.inject(ProjectsStore);
    tabsStore = TestBed.inject(TabsStore);
    moving = TestBed.inject(FileMoving);
    await store.load();
    await projectsStore.addProject('/code/p');
    await tabsStore.openTab('/code/p', '/code/p/src/a.ts');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    clearMocks();
  });

  const tabs = () => fileTabs(projectsStore.projects()[0]);

  it('moves an entry, says where and can take it back', async () => {
    await moving.move('/code/p', '/code/p/src/a.ts', '/code/p');

    expect(tabs()).toEqual(['/code/p/a.ts']);
    expect(moving.notice()).toEqual({
      message: '«a.ts» se ha movido a p',
      failed: false,
      undo: true,
    });

    await moving.undo();

    expect(tabs()).toEqual(['/code/p/src/a.ts']);
    expect(moving.notice()).toEqual({
      message: '«a.ts» ha vuelto a src',
      failed: false,
      undo: false,
    });
    expect(calls.length).toBe(2);
  });

  it('says why an entry cannot be moved, or taken back, and leaves the tabs alone', async () => {
    await moving.move('/code/p', '/code/p/src/a.ts', '/code/p/raw');
    refusal = 'Ya hay un «a.ts» en src';

    await moving.undo();

    expect(tabs()).toEqual(['/code/p/raw/a.ts']);
    expect(moving.notice()).toEqual({ message: refusal, failed: true, undo: false });
  });

  it('does nothing when the entry is already in that folder', async () => {
    expect(await moving.move('/code/p', '/code/p/src/a.ts', '/code/p/src')).toBeNull();
    expect(calls).toEqual([]);
    expect(moving.notice()).toBeNull();
  });

  it('keeps the tabs of what is renamed', async () => {
    await moving.rename('/code/p', '/code/p/src', 'lib');

    expect(tabs()).toEqual(['/code/p/lib/a.ts']);
    expect(moving.relocated()).toEqual({
      project: '/code/p',
      from: '/code/p/src',
      to: '/code/p/lib',
    });
  });

  it('removes the notice after a while', async () => {
    const timers = vi.spyOn(globalThis, 'setTimeout');

    await moving.move('/code/p', '/code/p/src/a.ts', '/code/p');
    const [expire] = timers.mock.calls.find(([, delay]) => delay === MOVE_NOTICE_MS)!;
    (expire as () => void)();

    expect(moving.notice()).toBeNull();
  });
});
