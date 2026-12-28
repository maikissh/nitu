import { TestBed } from '@angular/core/testing';
import { Channel } from '@tauri-apps/api/core';
import { clearMocks, mockIPC, mockWindows } from '@tauri-apps/api/mocks';

import { DataStore } from '../../../data/data-store';
import { AgentId, TerminalTab } from '../../../data/models';
import { findTerminal } from '../../../data/projects/workspace/tabs';
import { ClaudeHook } from '../../../data/terminals/session/terminal-processes';
import { AgentStates } from './agent-states';
import { TerminalSession } from './terminal-session';
import { TerminalSessions } from './terminal-sessions';

interface Opened {
  command: string;
  args: string[];
  output: Channel<ArrayBuffer | { exitCode: number }>;
  events: Channel<ClaudeHook>;
}

describe('TerminalSessions', () => {
  let opened: Opened[];
  let closed: number[];
  let failing: boolean;
  let store: DataStore;
  let sessions: TerminalSessions;
  let states: AgentStates;

  beforeEach(async () => {
    opened = [];
    closed = [];
    failing = false;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      },
    );
    vi.spyOn(TerminalSession.prototype, 'show').mockResolvedValue(true);
    vi.spyOn(document, 'hasFocus').mockReturnValue(false);
    vi.stubGlobal('Notification', class {});
    mockWindows('main');
    mockIPC(
      (command, args) => {
        if (command === 'read_drafts') {
          return { drafts: [], damaged: [] };
        }
        if (command === 'read_data_file') {
          return { kind: 'missing' };
        }
        if (command === 'open_agent_terminal' || command === 'open_terminal') {
          if (failing && command === 'open_agent_terminal') {
            throw 'no está';
          }
          opened.push({ ...(args as unknown as Opened), command });
          return opened.length;
        }
        if (command === 'close_terminal') {
          closed.push((args as { id: number }).id);
        }
        if (command === 'read_terminal_state') {
          return { busy: false, program: null, folder: null };
        }
        return command === 'folder_exists' ? true : null;
      },
      { shouldMockEvents: true },
    );
    store = TestBed.inject(DataStore);
    sessions = TestBed.inject(TerminalSessions);
    states = TestBed.inject(AgentStates);
    await store.load();
    await store.addProject('/p');
  });

  afterEach(() => {
    clearMocks();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  const tab = (id: string): TerminalTab | null => findTerminal(store.projects(), '/p', id);

  async function openAgent(agent: AgentId, hasMessages = false): Promise<string> {
    await store.openAgent('/p', 'a', '/p', { agent, conversation: 'before', hasMessages });
    await sessions.show('/p', 'a', document.createElement('div'));
    await vi.waitFor(() => expect(sessions.find('a')?.running).toBe(true));
    await vi.waitFor(() => expect(opened).toHaveLength(1));
    return 'a';
  }

  function print(text: string): void {
    const bytes = new TextEncoder().encode(text);
    const buffer = new ArrayBuffer(bytes.length);
    new Uint8Array(buffer).set(bytes);
    opened[0].output.onmessage(buffer);
  }

  function hook(name: string, sessionId: string, reason: string | null = null): void {
    const event = { name, sessionId, tool: null, reason, interrupted: false, background: false };
    opened[0].events.onmessage(event);
  }

  it('starts a new conversation for an agent without messages and saves it', async () => {
    await openAgent('claude');

    const conversation = tab('a')!.conversation!;
    expect(conversation).not.toBe('before');
    expect(opened[0].args).toEqual(['--session-id', conversation]);
  });

  it('resumes a conversation with messages, after the arguments of the settings', async () => {
    await store.setAgentSettings('claude', { args: '--model "opus 5"' });

    await openAgent('claude', true);

    expect(opened[0].args).toEqual(['--model', 'opus 5', '--resume', 'before']);
  });

  it('follows the conversation and the state that Claude reports', async () => {
    await openAgent('claude');

    hook('UserPromptSubmit', 'real');
    print('\x1b]0;✳ Arreglar el menú\x07');

    await vi.waitFor(() =>
      expect(tab('a')).toMatchObject({
        conversation: 'real',
        hasMessages: true,
        title: 'Arreglar el menú',
      }),
    );
    expect(states.statusOf('a')).toBe('working');

    hook('SessionEnd', 'real', 'clear');

    await vi.waitFor(() => expect(tab('a')!.hasMessages).toBe(false));
    expect(tab('a')!.conversation).not.toBe('real');
    expect(tab('a')!.title).toBeUndefined();
  });

  it('keeps the conversation of the main session of OpenCode', async () => {
    await openAgent('opencode');
    const title = btoa('Plan');

    print(`\x1b]7501;state=working:id=ses_main:title=${title}\x07`);
    print('\x1b]7501;state=working:id=ses_sub\x07');

    await vi.waitFor(() =>
      expect(tab('a')).toMatchObject({ conversation: 'ses_main', hasMessages: true, title: 'Plan' }),
    );
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(tab('a')!.conversation).toBe('ses_main');
  });

  it('leaves a plain terminal when the agent exits, and closes it when the shell does', async () => {
    await openAgent('claude');
    hook('UserPromptSubmit', 'real');

    opened[0].output.onmessage({ exitCode: 0 });

    await vi.waitFor(() => expect(opened[1]?.command).toBe('open_terminal'));
    expect(tab('a')).toEqual({ kind: 'terminal', id: 'a', cwd: '/p' });
    expect(states.statusOf('a')).toBeNull();

    opened[1].output.onmessage({ exitCode: 0 });

    await vi.waitFor(() => expect(tab('a')).toBeNull());
  });

  it('leaves a plain terminal when the agent cannot be opened', async () => {
    failing = true;
    await store.openAgent('/p', 'a', '/p', { agent: 'claude', conversation: 'before' });

    await sessions.show('/p', 'a', document.createElement('div'));

    await vi.waitFor(() => expect(opened[0]?.command).toBe('open_terminal'));
    expect(tab('a')).toEqual({ kind: 'terminal', id: 'a', cwd: '/p' });
  });

  it('tells which tab it opens for an agent', async () => {
    const id = await sessions.openAgent('/p', 'opencode');

    expect(tab(id!)).toMatchObject({ kind: 'terminal', agent: 'opencode' });
    expect(await sessions.openAgent('/nowhere', 'claude')).toBeNull();
  });

  it('closes the process of a tab that is closed', async () => {
    await openAgent('claude');
    await new Promise((resolve) => setTimeout(resolve, 0));

    await store.closeTab('/p', 'a');
    TestBed.tick();

    expect(sessions.find('a')).toBeNull();
    await vi.waitFor(() => expect(closed).toEqual([1]));
  });
});
