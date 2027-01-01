import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ProjectsStore } from '../../../../data/store/projects-store';
import { SettingsStore } from '../../../../data/store/settings-store';
import { Issue } from '../../../../data/issues/github-issues';
import { Agent, AGENTS } from '../../../../data/terminals/agents/agents';
import { TerminalSessions } from '../../../terminals/logic/sessions/terminal-sessions';
import { IssueActions } from '../../logic/issue-actions';
import { IssuesState, ProjectIssues } from '../../logic/project-issues';
import { IssuesList } from './issues-list';

const stored = { id: 'B', title: 'app', todo: '1', doing: '2', done: '3' };
const options = [
  { id: '1', name: 'Todo' },
  { id: '2', name: 'In Progress' },
  { id: '3', name: 'Done' },
  { id: '4', name: 'Review' },
];

function issue(number: number, status: string, body = ''): Issue {
  return {
    number,
    title: `Title ${number}`,
    body,
    url: `https://github.com/me/app/issues/${number}`,
    closed: false,
    closedAt: null,
    labels: [],
    assignees: [],
    status,
  };
}

const state = (issues: Issue[], changes: Partial<IssuesState> = {}): IssuesState => ({
  problem: null,
  repository: { owner: 'me', name: 'app' },
  board: { id: 'B', number: 1, title: 'My board', url: 'u', field: { id: 'F', options }, issues },
  missing: false,
  failure: null,
  ...changes,
});

const LAUNCHABLE_AGENTS = AGENTS.filter((agent) => agent.launch);

describe('IssuesList', () => {
  async function render(initial: IssuesState | null, board = true, loading = false) {
    const current = signal(initial);
    const commands: unknown[] = [];
    const done: unknown[][] = [];
    const agents = signal<Agent[]>(LAUNCHABLE_AGENTS.slice(0, 1));
    TestBed.configureTestingModule({
      providers: [
        { provide: ProjectsStore, useValue: { projects: signal([{ path: '/code', tabs: [], activeTab: null }]), activeProject: signal(null) } },
{ provide: SettingsStore, useValue: { agentSettings: signal({}) } },
        {
          provide: IssueActions,
          useValue: {
            working: signal(null),
            notice: signal(null),
            findAgents: async () => agents(),
            start: async (...args: unknown[]) => void done.push(['start', ...args]),
            openAgent: async (...args: unknown[]) => void done.push(['open', ...args]),
            finish: async (...args: unknown[]) => {
              done.push(['finish', ...args]);
              return null;
            },
          },
        },
        {
          provide: ProjectIssues,
          useValue: {
            root: signal('/code'),
            stored: signal(board ? stored : null),
            current,
            loading: signal(loading),
            load: async () => undefined,
          },
        },
        {
          provide: TerminalSessions,
          useValue: { runCommand: async (...args: unknown[]) => commands.push(args) },
        },
      ],
    });
    const fixture = TestBed.createComponent(IssuesList);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const rows = () =>
      [...element.querySelectorAll('.issues-list__row')].map((row) =>
        row.textContent!.replace(/\s+/g, ' ').trim(),
      );
    const press = async (key: string) => {
      element.querySelector('[role="tree"]')!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      await fixture.whenStable();
    };
    const unfold = async (title: string) => {
      const row = [...element.querySelectorAll<HTMLElement>('.issues-list__row')].find((found) =>
        found.textContent!.includes(title),
      )!;
      row.click();
      await fixture.whenStable();
    };
    const buttons = () =>
      [...element.querySelectorAll<HTMLButtonElement>('.issues-list__detail button')];
    const labels = () => buttons().map((button) => button.textContent!.trim());
    const click = async (label: string, within: ParentNode = element) => {
      [...within.querySelectorAll('button')]
        .find((button) => button.textContent!.trim() === label)!
        .click();
      await fixture.whenStable();
    };
    return { fixture, element, rows, press, current, commands, done, agents, unfold, labels, click };
  }

  it('offers in each group only its actions', async () => {
    const { unfold, labels } = await render(state([issue(1, '1'), issue(2, '2'), issue(3, '4'), issue(4, '3')]));
    const seen: Record<string, string[]> = {};
    await unfold('Hecho');

    for (const title of ['Title 1', 'Title 2', 'Title 3', 'Title 4']) {
      await unfold(title);
      seen[title] = labels();
      await unfold(title);
    }

    expect(seen).toEqual({
      'Title 1': ['Empezar', 'Empezar en un worktree', 'Terminar', 'Ver en GitHub'],
      'Title 2': ['Abrir agente', 'Terminar', 'Ver en GitHub'],
      'Title 3': ['Empezar', 'Empezar en un worktree', 'Terminar', 'Ver en GitHub'],
      'Title 4': ['Ver en GitHub'],
    });
  });

  it('starts with the only agent into the doing column', async () => {
    const { unfold, click, done, element } = await render(state([issue(1, '1')]));

    await unfold('Title 1');
    await click('Empezar');

    expect(done).toEqual([
      ['start', '/code', { board: 'B', field: 'F', column: '2' }, expect.objectContaining({ number: 1 }), 'claude'],
    ]);
    expect(element.querySelector('nt-context-menu')).toBeNull();
  });

  it('opens no worktree window without agents', async () => {
    const { unfold, click, agents, element, done } = await render(state([issue(1, '1')]));
    agents.set([]);

    await unfold('Title 1');
    await click('Empezar en un worktree');

    expect(element.querySelector('nt-worktree-form')).toBeNull();
    expect(done).toEqual([]);
  });

  it('asks which agent with several', async () => {
    HTMLElement.prototype.showPopover = () => undefined;
    const { unfold, click, done, agents, element } = await render(state([issue(2, '2')]));
    agents.set([...LAUNCHABLE_AGENTS]);

    await unfold('Title 2');
    await click('Abrir agente');
    expect(done).toEqual([]);
    await click('OpenCode', element.querySelector('nt-context-menu')!);

    expect(done).toEqual([['open', '/code', expect.objectContaining({ number: 2 }), 'opencode']]);
    expect(element.querySelector('nt-context-menu')).toBeNull();
  });

  it('asks before finishing and then moves into the done column', async () => {
    HTMLDialogElement.prototype.showModal = () => undefined;
    HTMLDialogElement.prototype.close = () => undefined;
    const { unfold, click, done, element } = await render(state([issue(1, '1')]));

    await unfold('Title 1');
    await click('Terminar');
    const dialog = element.querySelector('dialog')!;
    expect(dialog.textContent).toContain('¿Terminar la issue #1?');
    expect(dialog.textContent).toContain('Nitu no sube tus cambios');
    expect(done).toEqual([]);
    await click('Terminar', dialog);

    expect(done).toEqual([
      ['finish', '/code', { board: 'B', field: 'F', column: '3' }, expect.objectContaining({ number: 1 })],
    ]);
    expect(element.querySelector('dialog')).toBeNull();
  });

  it('shows the groups with their number, done folded and the column of other ones', async () => {
    const { element, rows } = await render(state([issue(1, '1'), issue(2, '4'), issue(3, '3')]));

    expect(rows()).toEqual(['Por hacer1', '#1Title 1', 'Haciendo0', 'Otras1', '#2Title 2Review', 'Hecho1']);
    expect(element.textContent).toContain('me/app');
    expect(element.textContent).toContain('My board');
  });

  it('unfolds the description as plain text and keeps it unfolded after an update', async () => {
    const body = '<img src=x>\nsecond';
    const { element, press, current, fixture } = await render(state([issue(1, '1', body)]));

    await press('ArrowDown');
    await press('Enter');

    expect(element.querySelector('.issues-list__body')!.textContent).toBe(body);
    expect(element.querySelector('.issues-list__body img')).toBeNull();
    expect(element.textContent).toContain('Sin asignar');

    current.set(state([issue(5, '1'), issue(1, '1', body)]));
    await fixture.whenStable();

    expect(element.querySelector('.issues-list__body')!.textContent).toBe(body);
    expect(element.querySelector('.issues-list__item--selected')!.textContent).toContain('Title 1');
  });

  it('says when there is no description', async () => {
    const { element, press } = await render(state([issue(1, '1')]));

    await press('ArrowDown');
    await press('ArrowRight');

    expect(element.querySelector('.issues-list__body')!.textContent).toBe('Sin descripción');
  });

  it('offers to choose a board when the project has none', async () => {
    const { element } = await render(state([], { board: null }), false);

    expect(element.textContent).toContain('Sin tablero de issues');
    expect(element.querySelector('.c-empty__text')!.textContent).toMatch(/issues de \S+\/\S+\.$/);
    expect(element.querySelector('[role="tree"]')).toBeNull();
  });

  it('says it is loading only while there is nothing else to show', async () => {
    const first = await render(null, false, true);
    expect(first.element.textContent).toContain('Cargando…');

    TestBed.resetTestingModule();
    const { element } = await render(state([], { board: null }), false, true);
    expect(element.textContent).not.toContain('Cargando…');
  });

  it('says when the board or a stored column is gone', async () => {
    const { element, current, fixture } = await render(state([], { board: null, missing: true }));
    expect(element.textContent).toContain('El tablero guardado ya no existe');

    current.set(state([], { board: { ...state([]).board!, field: null } }));
    await fixture.whenStable();

    expect(element.textContent).toContain('Una columna guardada del tablero ya no existe');
  });

  it('offers a new issue only with the board ready', async () => {
    const { element, current, fixture } = await render(state([]));
    const offered = () => element.textContent!.includes('Nueva issue');
    expect(offered()).toBe(true);

    for (const changes of [
      { problem: 'no-gh' as const },
      { board: null, missing: true },
      { board: { ...state([]).board!, field: null } },
    ]) {
      current.set(state([], changes));
      await fixture.whenStable();
      expect(offered()).toBe(false);
    }
  });

  it('writes the command of gh in a terminal without pressing Enter', async () => {
    const { element, commands } = await render(state([], { problem: 'no-scope', board: null, repository: null }));

    element.querySelector<HTMLButtonElement>('button.button--primary')!.click();

    expect(commands).toEqual([
      ['/code', expect.objectContaining({ command: 'gh auth refresh -s project', enter: false })],
    ]);
  });
});
