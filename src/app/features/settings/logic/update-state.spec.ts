import { TestBed } from '@angular/core/testing';
import { TabsStore } from '../../../data/store/tabs-store';
import { DraftsStore } from '../../../data/store/drafts-store';
import { emit } from '@tauri-apps/api/event';
import { clearMocks, mockIPC, mockWindows } from '@tauri-apps/api/mocks';

import { DataStore } from '../../../data/data-store';
import { ProjectsStore } from '../../../data/store/projects-store';
import { TerminalsStore } from '../../../data/store/terminals-store';
import {
  UPDATE_DOWNLOAD_EVENT,
  UpdateCheck,
  UpdateDownload,
} from '../../../data/settings/about/app-updates';
import { CLOSE_LIMIT_MS } from '../../../data/storage/app-closing';
import { UPDATE_CHECK_INTERVAL_MS, UpdateState } from './update-state';

const NEWER: UpdateCheck = { status: 'available', version: '1.0.1', selfUpdate: true };
const READY: UpdateDownload = { status: 'ready', version: '1.0.1' };

function downloading(percent: number | null): UpdateDownload {
  return { status: 'downloading', version: '1.0.1', percent };
}

describe('UpdateState', () => {
  let answer: UpdateCheck | 'failure';
  let download: UpdateDownload;
  let installFails: boolean;
  let downloadFails: boolean;
  let commands: string[];

  beforeEach(() => {
    vi.useFakeTimers();
    answer = { status: 'upToDate' };
    download = { status: 'idle' };
    installFails = false;
    downloadFails = false;
    commands = [];
    mockWindows('main');
    mockIPC(
      (command) => {
        commands.push(command);
        if (command === 'check_for_update') {
          if (answer === 'failure') {
            throw { code: 'updateCheckFailed' };
          }
          if (download.status === 'failed') {
            download = { status: 'idle' };
          }
          return answer;
        }
        if (command === 'download_update') {
          if (downloadFails) {
            throw { code: 'updateNotFound' };
          }
          download = downloading(null);
          return download;
        }
        if (command === 'read_update_download') {
          return download;
        }
        if (command === 'install_update' && installFails) {
          throw { code: 'updateInstallFailed' };
        }
        if (command === 'read_drafts') {
          return { drafts: [], damaged: [] };
        }
        if (command === 'read_data_file') {
          return { kind: 'missing' };
        }
        return null;
      },
      { shouldMockEvents: true },
    );
  });

  afterEach(() => {
    clearMocks();
    vi.useRealTimers();
  });

  async function start(): Promise<UpdateState> {
    const state = TestBed.inject(UpdateState);
    state.start();
    await vi.advanceTimersByTimeAsync(0);
    return state;
  }

  async function tell(status: UpdateDownload): Promise<void> {
    download = status;
    await emit(UPDATE_DOWNLOAD_EVENT, status);
  }

  async function loadWithTerminal(): Promise<DataStore> {
    const store = TestBed.inject(DataStore);
    const projectsStore = TestBed.inject(ProjectsStore);
    const terminalsStore = TestBed.inject(TerminalsStore);
    await store.load();
    await projectsStore.addProject('/work/nitu');
    await terminalsStore.openTerminal('/work/nitu', 'one', '/work/nitu');
    return store;
  }

  function checks(): number {
    return commands.filter((command) => command === 'check_for_update').length;
  }

  it('checks on start and every 24 hours without downloading anything', async () => {
    const state = await start();
    state.start();
    expect(checks()).toBe(1);

    answer = NEWER;
    await vi.advanceTimersByTimeAsync(UPDATE_CHECK_INTERVAL_MS - 1);
    expect(state.noticeVersion()).toBeNull();
    await vi.advanceTimersByTimeAsync(1);

    expect(state.noticeVersion()).toBe('1.0.1');
    expect(checks()).toBe(2);
    expect(commands).not.toContain('download_update');
  });

  it('gives no version to announce without a newer one', async () => {
    const state = await start();
    expect(state.noticeVersion()).toBeNull();

    answer = { status: 'noReleases' };
    await vi.advanceTimersByTimeAsync(UPDATE_CHECK_INTERVAL_MS);

    expect(state.lastCheck()).toEqual({ status: 'noReleases' });
    expect(state.noticeVersion()).toBeNull();
  });

  it('keeps what it knew when an automatic check fails', async () => {
    answer = NEWER;
    const state = await start();

    answer = 'failure';
    await vi.advanceTimersByTimeAsync(UPDATE_CHECK_INTERVAL_MS);

    expect(state.lastCheck()).toEqual(NEWER);
    expect(state.moment().kind).toBe('available');
  });

  it('does not announce a dismissed version again, but does the next one', async () => {
    answer = NEWER;
    const state = await start();

    state.dismissNotice();
    await vi.advanceTimersByTimeAsync(UPDATE_CHECK_INTERVAL_MS);
    expect(state.noticeVersion()).toBeNull();

    answer = { ...NEWER, version: '1.0.2' };
    await vi.advanceTimersByTimeAsync(UPDATE_CHECK_INTERVAL_MS);
    expect(state.noticeVersion()).toBe('1.0.2');
  });

  it('has not checked yet, then is checking and then up to date', async () => {
    const state = TestBed.inject(UpdateState);
    expect(state.moment()).toEqual({ kind: 'unchecked' });

    const checked = state.check();
    expect(state.moment()).toEqual({ kind: 'checking' });
    await checked;

    expect(state.moment()).toEqual({ kind: 'upToDate' });
  });

  it('says there are no releases', async () => {
    answer = { status: 'noReleases' };
    const state = TestBed.inject(UpdateState);

    await state.check();

    expect(state.moment()).toEqual({ kind: 'noReleases' });
  });

  it('gives the new version and whether this copy can install it', async () => {
    const state = TestBed.inject(UpdateState);
    for (const selfUpdate of [true, false]) {
      answer = { status: 'available', version: '1.0.1', selfUpdate };

      await state.check();

      expect(state.moment()).toEqual({ kind: 'available', version: '1.0.1', selfUpdate });
    }
  });

  it('says a check asked for has failed, until one works', async () => {
    answer = 'failure';
    const state = TestBed.inject(UpdateState);

    await state.check();
    expect(state.moment()).toMatchObject({ kind: 'checkFailed' });

    answer = { status: 'upToDate' };
    state.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(state.moment()).toEqual({ kind: 'upToDate' });
  });

  it('follows the download, with and without percentage, until it is ready', async () => {
    answer = NEWER;
    const state = await start();

    await state.download();
    expect(state.moment()).toEqual({ kind: 'downloading', version: '1.0.1', percent: null });

    await tell(downloading(40));
    expect(state.moment()).toEqual({ kind: 'downloading', version: '1.0.1', percent: 40 });

    await tell(READY);
    expect(state.moment()).toEqual({ kind: 'ready', version: '1.0.1' });
  });

  it('keeps the download over what a later check answers', async () => {
    answer = NEWER;
    const state = await start();
    await state.download();
    await tell(READY);

    answer = { status: 'upToDate' };
    await state.check();

    expect(state.moment()).toEqual({ kind: 'ready', version: '1.0.1' });
  });

  it('takes the download that Rust already has', async () => {
    answer = NEWER;
    download = downloading(70);
    const state = TestBed.inject(UpdateState);

    await state.check();

    expect(state.moment()).toEqual({ kind: 'downloading', version: '1.0.1', percent: 70 });
  });

  it('says the download failed and lets check again', async () => {
    answer = NEWER;
    const state = await start();
    await state.download();

    await tell({ status: 'failed', failure: { code: 'updateDownloadFailed' } });
    expect(state.moment()).toMatchObject({ kind: 'updateFailed' });

    answer = 'failure';
    await state.check();
    expect(state.moment()).toMatchObject({ kind: 'checkFailed' });

    answer = NEWER;
    await state.check();
    expect(state.moment().kind).toBe('available');
  });

  it('says it could not update when Rust refuses to download', async () => {
    answer = NEWER;
    downloadFails = true;
    const state = await start();

    await state.download();

    expect(state.moment()).toMatchObject({ kind: 'updateFailed' });
  });

  it('tells whether there are open terminals', async () => {
    const state = TestBed.inject(UpdateState);
    expect(state.hasOpenTerminals()).toBe(false);

    await loadWithTerminal();
    expect(state.hasOpenTerminals()).toBe(true);

    await TestBed.inject(TabsStore).closeTab('/work/nitu', 'one');
    expect(state.hasOpenTerminals()).toBe(false);
  });

  it('saves folders, pending writes and drafts before installing', async () => {
    const store = await loadWithTerminal();
    store.beforeClosing(() => TestBed.inject(TabsStore).setTerminalFolder('/work/nitu', 'one', '/work/nitu/src'));
    let written: () => void = () => undefined;
    void store.holdClosing(new Promise<void>((resolve) => (written = resolve)));
    TestBed.inject(DraftsStore).setDraft({
      project: '/work/nitu',
      path: '/work/nitu/a.ts',
      fingerprint: 'one',
      readText: () => 'text',
    });
    const state = TestBed.inject(UpdateState);
    commands = [];

    void state.restart();
    void state.restart();
    await vi.advanceTimersByTimeAsync(10);
    expect(state.restarting()).toBe(true);
    expect(commands).not.toContain('install_update');
    written();
    await vi.advanceTimersByTimeAsync(0);

    expect(commands).toEqual(['write_data_file', 'write_draft', 'install_update']);
  });

  it('installs even when saving does not end', async () => {
    const store = TestBed.inject(DataStore);
    void store.holdClosing(new Promise(() => undefined));
    const state = TestBed.inject(UpdateState);

    void state.restart();
    await vi.advanceTimersByTimeAsync(CLOSE_LIMIT_MS);

    expect(commands).toContain('install_update');
  });

  it('keeps working when the install fails and lets try again', async () => {
    await loadWithTerminal();
    download = READY;
    installFails = true;
    const state = await start();

    await state.restart();
    expect(state.moment()).toMatchObject({ kind: 'updateFailed' });
    expect(state.restarting()).toBe(false);
    expect(await TestBed.inject(TerminalsStore).openTerminal('/work/nitu', 'two', '/work/nitu')).toBe(true);

    await state.check();
    expect(state.moment()).toEqual({ kind: 'ready', version: '1.0.1' });
    installFails = false;
    commands = [];
    await state.restart();
    expect(commands).toContain('install_update');
  });
});
