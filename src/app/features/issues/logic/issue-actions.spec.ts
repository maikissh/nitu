import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';

import { SettingsStore } from '../../../data/store/settings-store';
import { Issue } from '../../../data/issues/github-issues';
import { AgentAvailability } from '../../terminals/logic/agents/agent-availability';
import { AgentSending } from '../../terminals/logic/agents/agent-sending';
import { TerminalSessions } from '../../terminals/logic/sessions/terminal-sessions';
import { IssueActions, issueProblemText } from './issue-actions';
import { ProjectIssues } from './project-issues';

const issue: Issue = {
  number: 12,
  title: 'Old title',
  body: '',
  url: 'https://github.com/me/app/issues/12',
  closed: false,
  closedAt: null,
  labels: [],
  assignees: [],
  status: '1',
};
const destination = { board: 'B', field: 'F', column: '2' };

describe('IssueActions', () => {
  let steps: string[];
  let answer: () => unknown;
  let tabId: string | null;
  let installed: Set<string>;
  let actions: IssueActions;

  beforeEach(() => {
    steps = [];
    tabId = 'tab';
    installed = new Set(['claude', 'opencode']);
    answer = () => ({
      status: 'ready',
      repository: { owner: 'me', name: 'app' },
      value: { issue: { ...issue, title: 'New title' }, warning: null },
    });
    mockIPC((command) => {
      steps.push(command);
      return answer();
    });
    TestBed.configureTestingModule({
      providers: [
        { provide: SettingsStore, useValue: { agentSettings: signal({}) } },
        {
          provide: AgentAvailability,
          useValue: { installed: () => installed, refresh: async () => undefined },
        },
        {
          provide: TerminalSessions,
          useValue: {
            openAgent: async (project: string, agent: string) => {
              steps.push(`open ${agent} in ${project}`);
              return tabId;
            },
          },
        },
        {
          provide: AgentSending,
          useValue: {
            sendToTab: async (_: string, id: string, text: string) =>
              steps.push(`send ${id} ${text.split('\n')[0]}`),
          },
        },
        { provide: ProjectIssues, useValue: { reload: async () => steps.push('reload') } },
      ],
    });
    actions = TestBed.inject(IssueActions);
  });

  afterEach(() => clearMocks());

  it('changes GitHub first and then opens the agent with the text just read', async () => {
    await actions.start('/p', destination, issue, 'claude');

    expect(steps).toEqual([
      'start_github_issue',
      'open claude in /p',
      'send tab Issue #12: New title',
      'reload',
    ]);
    expect(actions.notice()).toBeNull();
  });

  it('opens nothing when GitHub fails', async () => {
    answer = () => {
      throw 'GitHub no ha respondido a tiempo.';
    };
    await actions.start('/p', destination, issue, 'claude');

    expect(steps).toEqual(['start_github_issue', 'reload']);
    expect(actions.notice()).toEqual({ project: '/p', problem: { kind: 'external', error: 'GitHub no ha respondido a tiempo.' } });

    answer = () => ({ status: 'no-session' });
    await actions.start('/p', destination, issue, 'claude');

    expect(steps).not.toContain('open claude in /p');
    expect(issueProblemText(actions.notice()!.problem)).toContain('No se ha podido empezar');
  });

  it('says the warning of a start and still opens the agent', async () => {
    answer = () => ({ status: 'ready', value: { issue, warning: 'No se te ha podido asignar.' } });

    await actions.start('/p', destination, issue, 'opencode');

    expect(steps).toContain('open opencode in /p');
    expect(issueProblemText(actions.notice()!.problem)).toBe('No se te ha podido asignar.');
  });

  it('opens the agent again without touching GitHub', async () => {
    await actions.openAgent('/p', issue, 'claude');

    expect(steps).toEqual(['open claude in /p', 'send tab Issue #12: Old title']);

    tabId = null;
    await actions.openAgent('/p', issue, 'claude');

    expect(issueProblemText(actions.notice()!.problem)).toBe('No se ha podido abrir el agente.');
  });

  it('does not run two actions at once', async () => {
    const first = actions.start('/p', destination, issue, 'claude');
    const second = actions.start('/p', destination, issue, 'claude');
    await Promise.all([first, second]);

    expect(steps.filter((step) => step === 'start_github_issue')).toHaveLength(1);
    expect(actions.working()).toBeNull();
  });

  it('says when there is no agent', async () => {
    installed = new Set();

    expect(await actions.findAgents('/p', issue)).toEqual([]);
    expect(actions.notice()).toMatchObject({ needsAgent: true });
    expect(steps).toEqual([]);
  });

  it('gives back why an issue could not be finished', async () => {
    expect(await actions.finish('/p', destination, issue)).toBeNull();

    answer = () => {
      throw 'No se ha podido cerrar.';
    };

    expect(await actions.finish('/p', destination, issue)).toEqual({ kind: 'external', error: 'No se ha podido cerrar.' });
    expect(steps).toEqual(['finish_github_issue', 'reload', 'finish_github_issue', 'reload']);
  });

  describe('startInWorktree', () => {
    const start = () => actions.startInWorktree('/p.worktrees/12', destination, issue, 'claude');

    it('moves the issue and then opens the agent in the worktree with the issue written', async () => {
      expect(await start()).toEqual({ messages: [], retry: null });
      expect(steps).toEqual([
        'start_github_issue',
        'reload',
        'open claude in /p.worktrees/12',
        'send tab Issue #12: New title',
      ]);
      expect(actions.notice()).toBeNull();
    });

    it('opens no agent when GitHub fails and retries the whole of it', async () => {
      const good = answer;
      answer = () => {
        throw 'GitHub no ha respondido a tiempo.';
      };
      const step = await start();

      expect(steps).toEqual(['start_github_issue', 'reload']);
      expect(step.messages).toEqual([
        'El worktree se ha creado, pero no se ha podido empezar la issue #12.',
        'GitHub no ha respondido a tiempo.',
      ]);
      expect(actions.notice()?.project).toBe('/p.worktrees/12');

      answer = good;
      steps = [];
      expect(await step.retry!()).toEqual({ messages: [], retry: null });
      expect(steps).toContain('open claude in /p.worktrees/12');
      expect(actions.notice()).toBeNull();
    });

    it('says why GitHub is not ready', async () => {
      answer = () => ({ status: 'no-session' });

      const step = await start();

      expect(step.messages[1]).toBe('No has iniciado sesión en gh.');
      expect(step.retry).not.toBeNull();
      expect(steps).not.toContain('open claude in /p.worktrees/12');
    });

    it('retries only the agent when GitHub already moved the issue', async () => {
      tabId = null;
      const step = await start();

      expect(step.messages).toEqual(['El worktree se ha creado, pero no se ha podido abrir el agente.']);
      expect(actions.notice()).toEqual({ project: '/p.worktrees/12', problem: { kind: 'agent-not-opened' } });

      tabId = 'tab';
      steps = [];
      expect(await step.retry!()).toEqual({ messages: [], retry: null });
      expect(steps).toEqual(['open claude in /p.worktrees/12', 'send tab Issue #12: New title']);
    });

    it('opens the agent and gives the warning of the start', async () => {
      answer = () => ({ status: 'ready', value: { issue, warning: 'No se te ha podido asignar.' } });

      expect(await start()).toEqual({ messages: ['No se te ha podido asignar.'], retry: null });
      expect(steps).toContain('open claude in /p.worktrees/12');
    });
  });
});
