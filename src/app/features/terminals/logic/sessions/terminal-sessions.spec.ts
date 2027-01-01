import { TestBed } from '@angular/core/testing';
import { Channel } from '@tauri-apps/api/core';
import { clearMocks, mockIPC, mockWindows } from '@tauri-apps/api/mocks';

import { DataStore } from '../../../../data/data-store';
import { ProjectsStore } from '../../../../data/store/projects-store';
import { SettingsStore } from '../../../../data/store/settings-store';
import { TabsStore } from '../../../../data/store/tabs-store';
import { TerminalsStore } from '../../../../data/store/terminals-store';
import { AgentId, TerminalTab } from '../../../../data/models';
import { findTerminal } from '../../../../data/projects/workspace/tabs';
import { AGENTS, Agent, findAgent } from '../../../../data/terminals/agents/agents';
import { AgentHook } from '../../../../data/terminals/session/terminal-processes';
import { AgentSending } from '../agents/agent-sending';
import { AgentStates } from '../agents/agent-states';
import { TerminalSession } from '../screen/terminal-session';
import { TerminalSessions } from './terminal-sessions';

interface Opened {
  command: string;
  args: string[];
  output: Channel<ArrayBuffer | { exitCode: number }>;
  events: Channel<AgentHook>;
}

describe('TerminalSessions', () => {
  let opened: Opened[];
  let closed: number[];
  let failing: boolean;
  let shellFailing: boolean;
  let missing: boolean;
  let store: DataStore;
  let projectsStore: ProjectsStore;
  let terminalsStore: TerminalsStore;
  let settingsStore: SettingsStore;
  let tabsStore: TabsStore;
  let sessions: TerminalSessions;
  let states: AgentStates;

  beforeEach(async () => {
    opened = [];
    closed = [];
    failing = false;
    shellFailing = false;
    missing = false;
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
          if (shellFailing && command === 'open_terminal') {
            shellFailing = false;
            throw 'sin cmd';
          }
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
        if (command === 'stat_files') {
          return [{ kind: missing ? 'missing' : 'unknown' }];
        }
        return command === 'folder_exists' ? true : null;
      },
      { shouldMockEvents: true },
    );
    store = TestBed.inject(DataStore);
    projectsStore = TestBed.inject(ProjectsStore);
    terminalsStore = TestBed.inject(TerminalsStore);
    settingsStore = TestBed.inject(SettingsStore);
    tabsStore = TestBed.inject(TabsStore);
    sessions = TestBed.inject(TerminalSessions);
    states = TestBed.inject(AgentStates);
    await store.load();
    await projectsStore.addProject('/p');
  });

  afterEach(() => {
    clearMocks();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  const tab = (id: string): TerminalTab | null => findTerminal(projectsStore.projects(), '/p', id);

  async function openAgent(agent: AgentId, hasMessages = false): Promise<string> {
    await terminalsStore.openAgent('/p', 'a', '/p', { agent, conversation: 'before', hasMessages });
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
    const event = {
      name,
      sessionId,
      tool: null,
      reason,
      kind: null,
      status: null,
      interrupted: false,
      fatal: false,
      background: false,
      subagent: false,
    };
    opened[0].events.onmessage(event);
  }

  function subagentHook(name: string, sessionId: string): void {
    opened[0].events.onmessage({
      name,
      sessionId,
      tool: null,
      reason: null,
      kind: null,
      status: null,
      interrupted: false,
      fatal: false,
      background: false,
      subagent: true,
    });
  }

  it('starts a new conversation for an agent without messages and saves it', async () => {
    await openAgent('claude');

    const conversation = tab('a')!.conversation!;
    expect(conversation).not.toBe('before');
    expect(opened[0].args).toEqual(['--session-id', conversation]);
  });

  it('resumes a conversation with messages, after the arguments of the settings', async () => {
    await settingsStore.setAgentSettings('claude', { args: '--model "opus 5"' });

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
    await terminalsStore.openAgent('/p', 'a', '/p', { agent: 'claude', conversation: 'before' });

    await sessions.show('/p', 'a', document.createElement('div'));

    await vi.waitFor(() => expect(opened[0]?.command).toBe('open_terminal'));
    expect(tab('a')).toEqual({ kind: 'terminal', id: 'a', cwd: '/p' });
  });

  it('keeps the agent and its conversation when it cannot be opened again', async () => {
    failing = true;
    await terminalsStore.openAgent('/p', 'a', '/p', { agent: 'claude', conversation: 'before' });
    await terminalsStore.updateAgent('/p', 'a', { hasMessages: true });

    await sessions.show('/p', 'a', document.createElement('div'));
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(opened).toEqual([]);
    expect(tab('a')).toMatchObject({ agent: 'claude', conversation: 'before' });
  });

  it('keeps the conversation resumed inside Claude, not one that just started', async () => {
    await openAgent('claude');

    hook('SessionStart', 'ignored', 'startup');
    hook('SessionEnd', 'x', 'resume');
    hook('SessionStart', 'older', 'resume');

    await vi.waitFor(() =>
      expect(tab('a')).toMatchObject({ conversation: 'older', hasMessages: true }),
    );
  });

  it('tells which tab it opens for an agent', async () => {
    const id = await sessions.openAgent('/p', 'opencode');

    expect(tab(id!)).toMatchObject({ kind: 'terminal', agent: 'opencode' });
    expect(await sessions.openAgent('/nowhere', 'claude')).toBeNull();
  });

  it('opens an agent that cannot resume without a conversation or a status', async () => {
    const muse = findAgent('muse') as Agent;
    const { launch } = muse;
    delete muse.launch;
    onTestFinished(() => void (muse.launch = launch));
    const id = (await sessions.openAgent('/p', 'muse'))!;
    await sessions.show('/p', id, document.createElement('div'));
    await vi.waitFor(() => expect(opened[0]?.command).toBe('open_agent_terminal'));

    print('\x1b]7501;state=working\x07');
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(tab(id)).toEqual({ kind: 'terminal', id, cwd: '/p', agent: 'muse' });
    expect(states.statusOf(id)).toBeNull();

    opened[0].output.onmessage({ exitCode: 0 });

    await vi.waitFor(() => expect(opened[1]?.command).toBe('open_terminal'));
    expect(tab(id)).toEqual({ kind: 'terminal', id, cwd: '/p' });
  });

  async function openCodex(): Promise<string> {
    const id = (await sessions.openAgent('/p', 'codex'))!;
    await sessions.show('/p', id, document.createElement('div'));
    await vi.waitFor(() => expect(opened[0]?.command).toBe('open_agent_terminal'));
    return id;
  }

  it('saves the conversation that Codex gives with its first notice and shows its states', async () => {
    const id = await openCodex();
    expect(opened[0].args).toEqual([]);
    expect(tab(id)!.conversation).toBeUndefined();

    hook('UserPromptSubmit', 'real');

    await vi.waitFor(() =>
      expect(tab(id)).toMatchObject({ conversation: 'real', hasMessages: true }),
    );
    expect(states.statusOf(id)).toBe('working');
    hook('PermissionRequest', 'real');
    expect(states.statusOf(id)).toBe('asking');
    hook('PostToolUse', 'real');
    hook('Stop', 'real');
    expect(states.statusOf(id)).toBe('done');
    hook('Interrupt', 'real');
    expect(states.statusOf(id)).toBeNull();
  });

  it('follows a change of conversation of Codex, but not its subagents or a bad id', async () => {
    const id = await openCodex();

    hook('UserPromptSubmit', 'first');
    hook('UserPromptSubmit', 'second');
    subagentHook('Stop', 'other');
    hook('UserPromptSubmit', '--last');

    await vi.waitFor(() => expect(tab(id)!.conversation).toBe('second'));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(tab(id)!.conversation).toBe('second');
    expect(states.statusOf(id)).toBe('working');
  });

  it('resumes Codex with the id it gave', async () => {
    await openAgent('codex', true);

    expect(opened[0].args).toEqual(['resume', 'before']);
  });

  it('starts Codex again when it was closed before the first message', async () => {
    await openAgent('codex');

    expect(opened[0].args).toEqual([]);
    expect(tab('a')!.conversation).toBeUndefined();
  });

  it('chooses the conversation of GitHub Copilot when it starts and resumes it', async () => {
    await openAgent('copilot');

    const conversation = tab('a')!.conversation!;
    expect(opened[0].args).toEqual([`--session-id=${conversation}`]);
  });

  it('resumes each agent the way it asks for', async () => {
    const resumed = {
      copilot: ['--resume=before'],
      gemini: ['--resume', 'before'],
      'qwen-code': ['--resume', 'before'],
      pi: ['--session', 'before'],
      opencode2: ['--session', 'before'],
      cursor: ['--resume', 'before'],
      grok: ['--resume', 'before'],
      antigravity: ['--conversation', 'before'],
      kimi: ['--session', 'before'],
      dsh: ['.', '--backend=dsh', '--resume', 'before'],
      zcode: ['--resume', 'before'],
      muse: ['resume', 'before'],
    } as const;
    for (const [agent, args] of Object.entries(resumed)) {
      const id = `tab-${agent}`;
      await terminalsStore.openAgent('/p', id, '/p', {
        agent: agent as AgentId,
        conversation: 'before',
        hasMessages: true,
      });
      await sessions.show('/p', id, document.createElement('div'));
      await vi.waitFor(() => expect(opened.at(-1)?.args).toEqual(args));
    }
  });

  it.each(AGENTS.map((agent) => agent.id))(
    'takes a line of the editor and an issue in %s',
    async (agent) => {
      const written: string[] = [];
      vi.spyOn(TerminalSession.prototype, 'paste').mockImplementation(function (
        this: TerminalSession,
        text: string,
      ) {
        written.push(`${this.id} ${text}`);
        return this.running;
      });
      const sending = TestBed.inject(AgentSending);
      const id = (await sessions.openAgent('/p', agent))!;
      await sessions.show('/p', id, document.createElement('div'));
      await vi.waitFor(() => expect(sessions.find(id)?.running).toBe(true));

      await sending.send('/p', 'una línea');
      await sending.sendToTab('/p', id, 'una issue');

      expect(written).toEqual([`${id} una línea`, `${id} una issue`]);
      expect(sending.notice()).toBeNull();
    },
  );

  it('starts Pi again when the file of its conversation is gone', async () => {
    missing = true;

    await openAgent('pi', true);

    expect(opened[0].args).toEqual([]);
    expect(tab('a')).toMatchObject({ agent: 'pi', hasMessages: false });
    expect(tab('a')!.conversation).toBeUndefined();
  });

  it('forgets the conversation that an agent clears', async () => {
    await openAgent('gemini', true);

    hook('SessionEnd', 'before', 'clear');

    await vi.waitFor(() => expect(tab('a')!.hasMessages).toBe(false));
    expect(tab('a')!.conversation).toBeUndefined();
  });

  it('marks a question of Antigravity by what it sends to the terminal', async () => {
    await openAgent('antigravity');
    hook('PreInvocation', 'real');

    print('\x1b]9;4;4;0\x07');
    await vi.waitFor(() => expect(states.statusOf('a')).toBe('asking'));
    print('\x1b]9;4;0;0\x07');

    await vi.waitFor(() => expect(states.statusOf('a')).toBe('working'));
  });

  it('leaves no state after Escape in an agent that does not tell interruptions', async () => {
    await openAgent('gemini');
    hook('BeforeAgent', 'real');
    expect(states.statusOf('a')).toBe('working');

    sessions.find('a')!['watcher']!.interrupted();

    expect(states.statusOf('a')).toBeNull();
  });

  describe('the shell of a terminal', () => {
    const shellOf = (index: number) => (opened[index] as unknown as { shell?: string }).shell;

    async function openShown(shell?: 'cmd'): Promise<string> {
      await sessions.openShell('/p', shell);
      const id = projectsStore.projects()[0].tabs.map((item) => (item as TerminalTab).id).at(-1)!;
      await sessions.show('/p', id, document.createElement('div'));
      return id;
    }

    it('opens CMD for a CMD tab and nothing else for the usual one', async () => {
      await openShown('cmd');
      await vi.waitFor(() => expect(opened).toHaveLength(1));
      await openShown();
      await vi.waitFor(() => expect(opened).toHaveLength(2));

      expect(shellOf(0)).toBe('cmd');
      expect(opened[1]).not.toHaveProperty('shell');
    });

    it('opens CMD when a CMD tab is split', async () => {
      const id = await openShown('cmd');
      await sessions.splitShell('/p', 'main', 'right');
      const other = projectsStore
        .projects()[0]
        .tabs.map((item) => (item as TerminalTab).id)
        .find((item) => item !== id)!;
      await sessions.show('/p', other, document.createElement('div'));

      await vi.waitFor(() => expect(opened).toHaveLength(2));
      expect(shellOf(1)).toBe('cmd');
    });

    it('opens CMD again for a saved CMD tab', async () => {
      await terminalsStore.openTerminal('/p', 'saved', '/p', undefined, 'cmd');

      await sessions.show('/p', 'saved', document.createElement('div'));

      await vi.waitFor(() => expect(opened).toHaveLength(1));
      expect(shellOf(0)).toBe('cmd');
    });

    it('is still CMD when it is tried again after failing', async () => {
      shellFailing = true;
      const id = await openShown('cmd');
      await vi.waitFor(() => expect(sessions.find(id)?.failure()).toContain('sin cmd'));

      await sessions.show('/p', id, document.createElement('div'));

      await vi.waitFor(() => expect(opened).toHaveLength(1));
      expect(shellOf(0)).toBe('cmd');
    });
  });

  it('closes the process of a tab that is closed', async () => {
    await openAgent('claude');
    await new Promise((resolve) => setTimeout(resolve, 0));

    await tabsStore.closeTab('/p', 'a');
    TestBed.tick();

    expect(sessions.find('a')).toBeNull();
    await vi.waitFor(() => expect(closed).toEqual([1]));
  });

  it('follows a Claude typed by hand without turning the tab into an agent', async () => {
    const id = crypto.randomUUID();
    await terminalsStore.openTerminal('/p', id, '/p');
    await sessions.show('/p', id, document.createElement('div'));
    await vi.waitFor(() => expect(opened.length).toBe(1));
    const hook = (name: string) =>
      opened[0].events.onmessage({
        name,
        sessionId: crypto.randomUUID(),
        tool: null,
        reason: null,
        kind: null,
        status: null,
        interrupted: false,
        fatal: false,
        background: false,
        subagent: false,
      });

    hook('UserPromptSubmit');
    expect(states.statusOf(id)).toBe('working');
    expect(states.statusIn('/p')).toBe('working');
    hook('PermissionRequest');
    expect(states.statusOf(id)).toBe('asking');
    hook('SessionEnd');
    expect(states.statusOf(id)).toBeNull();

    const tab = findTerminal(projectsStore.projects(), '/p', id);
    expect(tab).not.toHaveProperty('agent');
    expect(tab).not.toHaveProperty('conversation');
  });
});
