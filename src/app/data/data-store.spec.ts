import { TestBed } from '@angular/core/testing';
import { clearMocks, mockIPC, mockWindows } from '@tauri-apps/api/mocks';
import { Window } from '@tauri-apps/api/window';

import { DRAFT_DELAY_MS, DataStore } from './data-store';
import { Draft, PendingDraft } from './models';
import { CLOSE_LIMIT_MS } from './storage/app-closing';

describe('DataStore', () => {
  let stored: string | null;
  let backup: string | null;
  let failing: string | null;
  let delays: number[];
  let files: Map<string, Draft>;
  let writes: number;
  let damagedDrafts: string[];
  let setAsideData: boolean;

  beforeEach(() => {
    stored = null;
    backup = null;
    failing = null;
    delays = [];
    files = new Map();
    writes = 0;
    damagedDrafts = [];
    setAsideData = false;
    mockIPC(async (command, args) => {
      if (command === failing) {
        throw 'sin permiso';
      }
      if (command === 'read_drafts') {
        return { drafts: [...files.values()], damaged: damagedDrafts };
      }
      if (command === 'write_draft') {
        const { draft } = args as { draft: Draft };
        writes += 1;
        files.set(`${draft.project} ${draft.path}`, draft);
        return null;
      }
      if (command === 'delete_draft') {
        const { project, path } = args as { project: string; path: string };
        files.delete(`${project} ${path}`);
        return null;
      }
      if (command === 'read_data_file') {
        return readStored();
      }
      if (command === 'write_data_file') {
        await new Promise((resolve) => setTimeout(resolve, delays.shift() ?? 0));
        stored = JSON.stringify((args as { data: unknown }).data);
        return null;
      }
      if (command === 'has_set_aside_data') {
        return setAsideData;
      }
      if (command === 'copy_data_file_aside') {
        setAsideData = true;
        return null;
      }
      setAsideData = true;
      backup = stored;
      stored = null;
      return '/datos/data.damaged-1.json';
    });
  });

  afterEach(() => clearMocks());

  function readStored() {
    if (stored === null) {
      return { kind: 'missing' };
    }
    try {
      return { kind: 'found', data: JSON.parse(stored) as unknown };
    } catch {
      return { kind: 'damaged' };
    }
  }

  async function reload(): Promise<DataStore> {
    TestBed.resetTestingModule();
    const store = TestBed.inject(DataStore);
    await store.load();
    return store;
  }

  it('starts with the initial data when nothing is saved', async () => {
    const store = await reload();

    expect(store.theme()).toBe('dark');
    expect(store.loadProblem()).toBeNull();
    expect(stored).toBeNull();
  });

  it('keeps the chosen theme after reloading', async () => {
    const store = await reload();

    expect(await store.setTheme('light')).toBe(true);

    expect((await reload()).theme()).toBe('light');
  });

  it('keeps the chosen tray icon after reloading, the white N at first', async () => {
    const store = await reload();
    expect(store.trayIcon()).toBe('normal');

    expect(await store.setTrayIcon('logo-green')).toBe(true);

    expect(store.trayIcon()).toBe('logo-green');
    expect((await reload()).trayIcon()).toBe('logo-green');
  });

  it('starts in English when nothing is saved', async () => {
    expect((await reload()).locale()).toBe('en');
  });

  it.each(['en', 'es'])('keeps the saved language %s', async (locale) => {
    stored = JSON.stringify({ version: 1, ...(locale === 'en' ? { locale } : {}) });
    const store = await reload();
    expect(store.locale()).toBe(locale);

    expect(await store.setTheme('light')).toBe(true);

    expect((await reload()).locale()).toBe(locale);
  });

  it('reads saved data without a language as Spanish', async () => {
    stored = JSON.stringify({ version: 1, theme: 'light' });

    expect((await reload()).locale()).toBe('es');
  });

  it('starts in English when the saved data is damaged', async () => {
    stored = '{ "theme": ';

    expect((await reload()).locale()).toBe('en');
  });

  it('starts in English when the saved data cannot be read', async () => {
    stored = JSON.stringify({ version: 1 });
    failing = 'read_data_file';

    expect((await reload()).locale()).toBe('en');
  });

  it('stays in English when a new user only changes the zoom', async () => {
    const store = await reload();

    expect(await store.changeZoom('in')).toBe(true);

    expect((await reload()).locale()).toBe('en');
  });

  it('keeps the chosen language after reloading', async () => {
    const store = await reload();

    expect(await store.setLocale('es')).toBe(true);
    expect((await reload()).locale()).toBe('es');

    expect(await (await reload()).setLocale('en')).toBe(true);
    expect((await reload()).locale()).toBe('en');
  });

  it('saves in the order of the changes', async () => {
    const store = await reload();
    delays = [20, 0];

    await Promise.all([store.setTheme('light'), store.setTheme('system')]);

    expect(store.theme()).toBe('system');
    expect((await reload()).theme()).toBe('system');
  });

  it('keeps the previous theme when saving fails and saves the next change', async () => {
    const store = await reload();
    failing = 'write_data_file';

    expect(await store.setTheme('light')).toBe(false);
    expect(store.theme()).toBe('dark');

    failing = null;
    expect(await store.setTheme('light')).toBe(true);
  });

  it('sets damaged data aside, reports it and saves again', async () => {
    for (const damaged of ['{ "theme": ', '{ "version": 99 }']) {
      stored = damaged;

      const store = await reload();

      expect(backup).toBe(damaged);
      expect(store.theme()).toBe('dark');
      expect(store.loadProblem()).toEqual({
        kind: 'damaged',
        backupPath: '/datos/data.damaged-1.json',
      });
      expect(await store.setTheme('light')).toBe(true);
    }
  });

  it('does not save over data it could not read or set aside', async () => {
    for (const command of ['read_data_file', 'set_aside_data_file']) {
      stored = 'not json';
      failing = command;

      const store = await reload();

      expect(store.loadProblem()).toEqual({ kind: 'unreadable', reason: 'sin permiso' });
      expect(await store.setTheme('light')).toBe(false);
      expect(stored).toBe('not json');
    }
  });

  it('does not save before loading', async () => {
    stored = '{ "version": 1, "theme": "light" }';

    expect(await TestBed.inject(DataStore).setTheme('system')).toBe(false);
    expect(stored).toBe('{ "version": 1, "theme": "light" }');
  });

  it('keeps the projects and the panel widths after reloading', async () => {
    const store = await reload();

    await store.addProject('/code/a');
    await store.addProject('/code/b');
    await store.activateProject('/code/a');
    await store.setPanelWidth('files', 30);

    const reloaded = await reload();
    expect(reloaded.projects()).toEqual([
      { path: '/code/a', tabs: [], activeTab: null },
      { path: '/code/b', tabs: [], activeTab: null },
    ]);
    expect(reloaded.activeProject()?.path).toBe('/code/a');
    expect(reloaded.panelWidths()).toEqual({ projects: 22, files: 30 });
  });

  it('has no active project after removing the last one', async () => {
    const store = await reload();
    await store.addProject('/code/a');

    expect(await store.removeProject('/code/a')).toBe(true);

    expect(store.projects()).toEqual([]);
    expect(store.activeProject()).toBeNull();
  });

  it('does not save an invalid change', async () => {
    const store = await reload();

    expect(await store.addProject('relative')).toBe(false);
    expect(stored).toBeNull();
  });

  const unsaved = (project: string, text: string, path = '/code/web/a.ts'): PendingDraft => ({
    project,
    path,
    fingerprint: '3-abc',
    readText: () => text,
  });

  it('keeps the tabs of each project after reloading', async () => {
    const store = await reload();
    await store.addProject('/code/a');
    await store.addProject('/code/b');

    await store.openTab('/code/a', '/code/a/1');
    await store.openTab('/code/a', '/code/a/2');
    await store.openTab('/code/a', '/code/a/3');
    await store.openTab('/code/b', '/code/b/1');
    await store.activateTabNumber('/code/a', 1);
    await store.activateTab('/code/a', '/code/a/2');
    await store.closeTab('/code/a', '/code/a/2');
    await store.closeTab('/code/b', '/code/b/1');

    const [a, b] = (await reload()).projects();
    expect(a).toMatchObject({ tabs: ['/code/a/1', '/code/a/3'], activeTab: '/code/a/3' });
    expect(b).toMatchObject({ tabs: [], activeTab: null });
  });

  describe('drafts', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('writes shortly after typing, once, with the latest text', async () => {
      const store = await reload();

      store.setDraft(unsaved('/code', 'a'));
      store.setDraft(unsaved('/code', 'ab'));
      expect(store.draftFor('/code', '/code/web/a.ts')?.text).toBe('ab');
      expect(writes).toBe(0);
      await vi.advanceTimersByTimeAsync(DRAFT_DELAY_MS);

      expect(writes).toBe(1);
      expect([...files.values()]).toEqual([
        { project: '/code', path: '/code/web/a.ts', fingerprint: '3-abc', text: 'ab' },
      ]);
    });

    it('does not put off writing while the typing goes on', async () => {
      const store = await reload();

      for (let step = 0; step < 4; step += 1) {
        store.setDraft(unsaved('/code', `${step}`));
        await vi.advanceTimersByTimeAsync(DRAFT_DELAY_MS / 2);
      }

      expect(writes).toBe(2);
    });

    it('keeps apart the same file open in two projects', async () => {
      const store = await reload();
      store.setDraft(unsaved('/code', 'outer'));
      store.setDraft(unsaved('/code/web', 'inner'));
      await store.flushDrafts();

      const reloaded = await reload();
      expect(reloaded.draftFor('/code', '/code/web/a.ts')?.text).toBe('outer');
      expect(reloaded.draftFor('/code/web', '/code/web/a.ts')?.text).toBe('inner');

      expect(await reloaded.discardDraft('/code', '/code/web/a.ts')).toBe(true);

      expect(reloaded.hasDraft('/code', '/code/web/a.ts')).toBe(false);
      expect([...files.values()].map((draft) => draft.text)).toEqual(['inner']);
    });

    it('does not write a draft discarded before its turn', async () => {
      const store = await reload();
      store.setDraft(unsaved('/code', 'a'));

      await store.discardDraft('/code', '/code/web/a.ts');
      await vi.advanceTimersByTimeAsync(DRAFT_DELAY_MS);

      expect(writes).toBe(0);
      expect(files.size).toBe(0);
    });

    it('deletes a draft discarded while it is being written', async () => {
      const store = await reload();
      store.setDraft(unsaved('/code', 'a'));

      await Promise.all([store.flushDrafts(), store.discardDraft('/code', '/code/web/a.ts')]);

      expect(files.size).toBe(0);
    });

    it('discards all the drafts of one project', async () => {
      const store = await reload();
      store.setDraft(unsaved('/code', '1'));
      store.setDraft(unsaved('/code', '2', '/code/b.ts'));
      store.setDraft(unsaved('/code/web', '3'));
      await store.flushDrafts();
      expect(store.hasProjectDrafts('/code')).toBe(true);

      expect(await store.discardProjectDrafts('/code')).toBe(true);

      expect(store.hasProjectDrafts('/code')).toBe(false);
      expect([...files.values()].map((draft) => draft.text)).toEqual(['3']);
    });

    it('reports a failed write and tries it again', async () => {
      const store = await reload();
      failing = 'write_draft';
      store.setDraft(unsaved('/code', 'a'));

      expect(await store.flushDrafts()).toBe(false);
      expect(store.draftFailed()).toBe(true);

      failing = null;
      expect(await store.flushDrafts()).toBe(true);
      expect(store.draftFailed()).toBe(false);
      expect(files.size).toBe(1);
    });

    it('writes what is pending when the window is closed', async () => {
      mockWindows('main');
      let close: ((event: unknown) => Promise<void>) | undefined;
      const listen = vi.spyOn(Window.prototype, 'onCloseRequested').mockImplementation(async (handler) => {
        close = handler as (event: unknown) => Promise<void>;
        return () => undefined;
      });
      const store = await reload();
      store.setDraft(unsaved('/code', 'a'));

      await close!({});

      expect(files.size).toBe(1);
      listen.mockRestore();
    });

    describe('that belong to no tab', () => {
      const tab = { path: '/code', tabs: ['/code/a'] };
      const draft = (path: string, project = '/code'): Draft => ({
        project,
        path,
        fingerprint: '3-abc',
        text: 'x',
      });
      const data = (projects: unknown[]) => JSON.stringify({ version: 1, projects });

      beforeEach(() => {
        for (const item of [draft('/code/a'), draft('/code/b'), draft('/old/a', '/old')]) {
          files.set(`${item.project} ${item.path}`, item);
        }
      });

      const kept = () => [...files.values()].map((item) => item.path);

      it('are deleted when the data was read whole', async () => {
        stored = data([tab]);

        const store = await reload();

        expect(kept()).toEqual(['/code/a']);
        expect(store.hasDraft('/code', '/code/b')).toBe(false);
        expect(store.hasDraft('/code', '/code/a')).toBe(true);
      });

      it('are kept, also the next times, when something could not be read', async () => {
        for (const doubtful of [
          null,
          'not json',
          '{ "version": 2 }',
          '{ "version": 1 }',
          data([tab, { path: 'relative', tabs: [] }]),
          data([{ ...tab, tabs: ['/code/a', 3] }]),
          data([{ path: '/code' }]),
        ]) {
          stored = doubtful;
          setAsideData = false;

          await reload();
          expect(kept()).toHaveLength(3);

          stored = data([tab]);
          const store = await reload();
          expect(kept()).toHaveLength(3);
          expect(store.hasDraft('/code', '/code/b')).toBe(true);
        }
      });

      it('are kept when the data cannot be read or the copy cannot be made', async () => {
        for (const [command, contents] of [
          ['read_data_file', data([tab])],
          ['copy_data_file_aside', data([{ path: '/code' }])],
          ['has_set_aside_data', data([tab])],
        ]) {
          stored = contents;
          failing = command;

          await reload();

          expect(kept()).toHaveLength(3);
          expect(stored).toBe(contents);
        }
      });
    });

    it('does not wait for ever to close the window', async () => {
      mockWindows('main');
      let close: ((event: unknown) => Promise<void>) | undefined;
      const listen = vi.spyOn(Window.prototype, 'onCloseRequested').mockImplementation(async (handler) => {
        close = handler as (event: unknown) => Promise<void>;
        return () => undefined;
      });
      const store = await reload();
      void store.holdClosing(new Promise(() => undefined));
      let closed = false;

      void close!({}).then(() => (closed = true));
      await vi.advanceTimersByTimeAsync(CLOSE_LIMIT_MS - 1);
      expect(closed).toBe(false);
      await vi.advanceTimersByTimeAsync(1);

      expect(closed).toBe(true);
      listen.mockRestore();
    });

    it('waits for a file being saved before closing', async () => {
      mockWindows('main');
      let close: ((event: unknown) => Promise<void>) | undefined;
      const listen = vi.spyOn(Window.prototype, 'onCloseRequested').mockImplementation(async (handler) => {
        close = handler as (event: unknown) => Promise<void>;
        return () => undefined;
      });
      const store = await reload();
      let finish: (() => void) | undefined;
      void store.holdClosing(new Promise<void>((resolve) => (finish = resolve)));
      let closed = false;

      const closing = close!({}).then(() => (closed = true));
      await vi.advanceTimersByTimeAsync(10);
      expect(closed).toBe(false);
      finish!();
      await closing;

      expect(closed).toBe(true);
      listen.mockRestore();
    });

    it('reports damaged drafts and does not write over drafts it could not read', async () => {
      damagedDrafts = ['/datos/drafts/x.damaged-1.json'];
      expect((await reload()).loadProblem()).toEqual({
        kind: 'damagedDrafts',
        backupPaths: damagedDrafts,
      });

      failing = 'read_drafts';
      const store = await reload();
      expect(store.loadProblem()).toEqual({ kind: 'unreadableDrafts', reason: 'sin permiso' });
      failing = null;
      store.setDraft(unsaved('/code', 'a'));

      expect(await store.flushDrafts()).toBe(false);
      expect(writes).toBe(0);
    });
  });

  it('moves the tabs and their unsaved texts to the new path', async () => {
    const store = await reload();
    await store.addProject('/p');
    await store.openTab('/p', '/p/src/a.ts');
    store.setDraft({ project: '/p', path: '/p/src/a.ts', fingerprint: 'h1', readText: () => 'uno' });
    await store.flushDrafts();
    let moved = 0;

    expect(await store.movePaths('/p', '/p/src', '/p/lib', () => (moved += 1))).toBe(true);

    expect(moved).toBe(1);
    expect([...files.values()]).toEqual([
      { project: '/p', path: '/p/lib/a.ts', fingerprint: 'h1', text: 'uno' },
    ]);
    const reloaded = await reload();
    expect(reloaded.projects()[0].tabs).toEqual(['/p/lib/a.ts']);
    expect(reloaded.draftFor('/p', '/p/lib/a.ts')?.text).toBe('uno');
  });

  it('leaves tabs and unsaved texts alone when the move cannot be saved', async () => {
    for (const command of ['write_draft', 'write_data_file']) {
      files.clear();
      stored = null;
      failing = null;
      const store = await reload();
      await store.addProject('/p');
      await store.openTab('/p', '/p/a.ts');
      store.setDraft({ project: '/p', path: '/p/a.ts', fingerprint: 'h1', readText: () => 'uno' });
      await store.flushDrafts();
      failing = command;

      expect(await store.movePaths('/p', '/p/a.ts', '/p/b.ts', () => undefined)).toBe(false);

      expect(store.projects()[0].tabs).toEqual(['/p/a.ts']);
      expect(store.hasDraft('/p', '/p/a.ts')).toBe(true);
      expect([...files.values()].map((draft) => draft.path)).toEqual(['/p/a.ts']);
    }
  });
});
