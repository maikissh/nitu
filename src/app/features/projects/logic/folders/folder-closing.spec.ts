import { TestBed } from '@angular/core/testing';
import { Channel } from '@tauri-apps/api/core';
import { clearMocks, mockIPC, mockWindows } from '@tauri-apps/api/mocks';

import { DataStore } from '../../../../data/data-store';
import { ProjectsStore } from '../../../../data/store/projects-store';
import { TerminalsStore } from '../../../../data/store/terminals-store';
import { findTerminal } from '../../../../data/projects/workspace/tabs';
import { TerminalSession } from '../../../terminals/logic/screen/terminal-session';
import { TerminalSessions } from '../../../terminals/logic/sessions/terminal-sessions';
import { FolderClosing } from './folder-closing';

describe('FolderClosing', () => {
  let opened: { cwd: string; output: Channel<{ exitCode: number }> }[];
  let calls: [string, unknown][];
  let inside: number[];
  let failure: unknown;
  let opening: Promise<void>;
  let store: DataStore;
  let projectsStore: ProjectsStore;
  let terminalsStore: TerminalsStore;
  let sessions: TerminalSessions;
  let closing: FolderClosing;

  beforeEach(async () => {
    opened = [];
    calls = [];
    inside = [];
    failure = null;
    opening = Promise.resolve();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      },
    );
    vi.spyOn(TerminalSession.prototype, 'show').mockResolvedValue(true);
    vi.spyOn(document, 'hasFocus').mockReturnValue(false);
    mockWindows('main');
    mockIPC(
      async (command, args) => {
        if (command === 'read_drafts') {
          return { drafts: [], damaged: [] };
        }
        if (command === 'read_data_file') {
          return { kind: 'missing' };
        }
        if (command === 'open_terminal' || command === 'open_agent_terminal') {
          opened.push(args as unknown as (typeof opened)[number]);
          const id = opened.length;
          await opening;
          return id;
        }
        if (command === 'terminals_in_folder') {
          return inside;
        }
        if (command === 'close_folder_processes') {
          calls.push([command, args]);
          if (failure) {
            throw failure;
          }
        }
        if (command === 'read_terminal_state') {
          return { busy: false, program: null, folder: null };
        }
        if (command === 'git_changes' || command === 'git_worktrees' || command === 'stat_files') {
          return [];
        }
        return command === 'folder_exists' ? true : null;
      },
      { shouldMockEvents: true },
    );
    store = TestBed.inject(DataStore);
    projectsStore = TestBed.inject(ProjectsStore);
    terminalsStore = TestBed.inject(TerminalsStore);
    sessions = TestBed.inject(TerminalSessions);
    closing = TestBed.inject(FolderClosing);
    await store.load();
    await projectsStore.addProject('/p');
    await projectsStore.openWorktree('/p', '/p.worktrees/w');
    await projectsStore.addProject('/other');
  });

  afterEach(() => {
    clearMocks();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  const show = (project: string, id: string) =>
    sessions.show(project, id, document.createElement('div'));

  async function start(project: string, id: string): Promise<void> {
    await terminalsStore.openTerminal(project, id, project);
    const before = opened.length;
    await show(project, id);
    await vi.waitFor(() => expect(sessions.find(id)?.processId).toBe(before + 1));
  }

  it('closes the terminals of the folder and those of other projects that are inside', async () => {
    await start('/p.worktrees/w', 'own');
    await start('/other', 'visitor');
    await start('/p', 'apart');
    inside = [2];

    await closing.whileClosed('/p.worktrees/w', async () => {
      expect(calls).toEqual([
        ['close_folder_processes', { folder: '/p.worktrees/w', ids: [1, 2] }],
      ]);
    });

    expect([sessions.find('own'), sessions.find('visitor')]).toEqual([null, null]);
    expect(sessions.find('apart')?.running).toBe(true);
    expect(findTerminal(projectsStore.projects(), '/p.worktrees/w', 'own')).not.toBeNull();
    expect(findTerminal(projectsStore.projects(), '/other', 'visitor')).not.toBeNull();
  });

  it('waits for a terminal that is still opening', async () => {
    let open!: () => void;
    opening = new Promise((resolve) => (open = resolve));
    await terminalsStore.openTerminal('/p.worktrees/w', 'slow', '/p.worktrees/w');
    await show('/p.worktrees/w', 'slow');
    await vi.waitFor(() => expect(opened).toHaveLength(1));
    const task = vi.fn().mockResolvedValue(undefined);

    const done = closing.whileClosed('/p.worktrees/w', task);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(task).not.toHaveBeenCalled();
    open();
    await done;

    expect(calls).toEqual([
      ['close_folder_processes', { folder: '/p.worktrees/w', ids: [1] }],
    ]);
  });

  it('opens nothing in the folder until the task ends, and then lets it be opened again', async () => {
    await start('/p.worktrees/w', 'own');
    await terminalsStore.openTerminal('/other', 'saved', '/p.worktrees/w/app');
    const restarts = sessions.restarts();

    await closing.whileClosed('/p.worktrees/w', async () => {
      await show('/p.worktrees/w', 'own');
      await show('/other', 'saved');
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(opened).toHaveLength(1);
      expect(sessions.restarts()).toBe(restarts);
    });

    expect(sessions.restarts()).toBe(restarts + 1);
    await show('/p.worktrees/w', 'own');
    await vi.waitFor(() => expect(opened).toHaveLength(2));
  });

  it('says what could not be closed, does not go on and lets the folder be used', async () => {
    await start('/p.worktrees/w', 'own');
    failure = { code: 'folderInUse', programs: ['vim (7)'] };
    const task = vi.fn().mockResolvedValue(undefined);

    await expect(closing.whileClosed('/p.worktrees/w', task)).rejects.toEqual(failure);

    expect(task).not.toHaveBeenCalled();
    await show('/p.worktrees/w', 'own');
    await vi.waitFor(() => expect(opened).toHaveLength(2));
  });
});
