import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';

import { DataStore } from '../../../data/data-store';
import { originalProject } from '../../../data/projects/worktrees/original-project';
import { BoardIssues } from '../../../data/issues/github-issues';
import { PanelSide, Project } from '../../../data/models';
import { PanelView } from '../../projects/logic/navigation/panel-view';
import { ProjectIssues } from './project-issues';

interface Call {
  command: string;
  args: Record<string, unknown>;
  answer: (value: unknown) => void;
  fail: (reason: string) => void;
}

const repository = { owner: 'me', name: 'app' };
const board = (title: string): BoardIssues => ({ id: title, number: 1, title, url: 'u', field: null, issues: [] });
const ready = (value: unknown) => ({ status: 'ready', repository, value });
const issueBoard = { id: 'B', title: 'app', todo: '1', doing: '2', done: '3' };

describe('ProjectIssues', () => {
  const projects = signal<Project[]>([]);
  const activePath = signal('/code');
  const hidden = signal<PanelSide[]>([]);
  let calls: Call[];

  beforeEach(() => {
    projects.set([
      { path: '/code', tabs: [], activeTab: null, issueBoard },
      { path: '/other', tabs: [], activeTab: null, issueBoard: { ...issueBoard, id: 'C' } },
      { path: '/plain', tabs: [], activeTab: null },
    ]);
    activePath.set('/code');
    hidden.set([]);
    calls = [];
    mockIPC((command, args) =>
      new Promise((answer, fail) =>
        calls.push({ command, args: args as Call['args'], answer, fail }),
      ),
    );
    TestBed.configureTestingModule({
      providers: [
        {
          provide: DataStore,
          useValue: {
            activeProject: () => projects().find((each) => each.path === activePath()) ?? null,
            activeOriginal: () => originalProject(projects(), activePath()),
            hiddenPanels: hidden,
          },
        },
      ],
    });
  });

  afterEach(() => clearMocks());

  async function settle(): Promise<void> {
    TestBed.tick();
    await new Promise((resolve) => setTimeout(resolve));
    TestBed.tick();
  }

  function start() {
    const issues = TestBed.inject(ProjectIssues);
    const panel = TestBed.inject(PanelView);
    return { issues, panel };
  }

  it('asks nothing while the view is closed or hidden', async () => {
    const { issues, panel } = start();
    await settle();
    window.dispatchEvent(new Event('focus'));
    await issues.load();
    hidden.set(['files']);
    panel.show('issues');
    await settle();

    expect(calls).toEqual([]);
  });

  it('reads when the view opens and on focus, without two equal reads at once', async () => {
    const { issues, panel } = start();
    panel.show('issues');
    await settle();
    window.dispatchEvent(new Event('focus'));
    await issues.load();

    expect(calls.map(({ command, args }) => [command, args['board']])).toEqual([['github_board_issues', 'B']]);
    expect(issues.loading()).toBe(true);
    calls[0].answer(ready(board('one')));
    await settle();

    expect(issues.current()?.board?.title).toBe('one');
    expect(issues.loading()).toBe(false);
  });

  it('reads the board of the original in a worktree', async () => {
    projects.update((list) => [
      ...list,
      { path: '/code-fix', worktreeOf: '/code', tabs: [], activeTab: null },
    ]);
    activePath.set('/code-fix');
    const { panel } = start();
    panel.show('issues');
    await settle();

    expect(calls.map(({ args }) => args['board'])).toEqual(['B']);
  });

  it('only checks the access of a project without a board', async () => {
    const { issues, panel } = start();
    activePath.set('/plain');
    panel.show('issues');
    await settle();
    calls[0].answer(ready(null));
    await settle();

    expect(calls.map(({ command }) => command)).toEqual(['github_access']);
    expect(issues.current()?.repository).toEqual(repository);
  });

  it('discards the answer of a project that is no longer the active one', async () => {
    const { issues, panel } = start();
    panel.show('issues');
    await settle();
    activePath.set('/other');
    await settle();
    calls[1].answer(ready(board('other')));
    calls[0].answer(ready(board('late')));
    await settle();

    expect(issues.current()?.board?.title).toBe('other');
    activePath.set('/code');
    expect(issues.current()).toBeNull();
  });

  it('keeps the previous issues while it reads and when it fails', async () => {
    const { issues, panel } = start();
    panel.show('issues');
    await settle();
    calls[0].answer(ready(board('one')));
    await settle();
    void issues.load();

    expect(issues.current()?.board?.title).toBe('one');
    calls[1].fail('Sin red');
    await settle();

    expect(issues.current()?.board?.title).toBe('one');
    expect(issues.current()?.failure).toBe('Sin red');
  });

  it('shows a created issue until GitHub gives it back, without repeating it', async () => {
    const issue = (number: number, status: string | null) => ({
      number,
      title: `t${number}`,
      body: '',
      url: `https://github.com/me/app/issues/${number}`,
      closed: false,
      closedAt: null,
      labels: [],
      assignees: [],
      status,
    });
    const { issues, panel } = start();
    const listed = () => issues.current()?.board?.issues.map(({ number, status }) => [number, status]);
    panel.show('issues');
    await settle();
    calls[0].answer(ready({ ...board('one'), issues: [issue(1, '1')] }));
    await settle();
    issues.add('/code', 'B', issue(2, '1'));

    expect(listed()).toEqual([[1, '1'], [2, '1']]);
    calls[1].answer(ready({ ...board('one'), issues: [issue(1, '1'), issue(2, null)] }));
    await settle();
    expect(listed()).toEqual([[1, '1'], [2, '1']]);

    void issues.load();
    calls[2].answer(ready({ ...board('one'), issues: [issue(2, '2'), issue(1, '1')] }));
    await settle();
    expect(listed()).toEqual([[2, '2'], [1, '1']]);
  });

  it('reads again after an action done while it was reading', async () => {
    const { issues, panel } = start();
    panel.show('issues');
    await settle();

    await issues.reload();
    expect(calls).toHaveLength(1);
    calls[0].answer(ready(board('old')));
    await settle();

    expect(calls).toHaveLength(2);
    calls[1].answer(ready(board('new')));
    await settle();
    expect(issues.current()?.board?.title).toBe('new');
    expect(calls).toHaveLength(2);
  });

  it('keeps the problem and searches for gh again when asked', async () => {
    const { issues, panel } = start();
    panel.show('issues');
    await settle();
    calls[0].answer({ status: 'no-gh' });
    await settle();
    void issues.load(true);

    expect(issues.current()?.problem).toBe('no-gh');
    expect(calls[1].args['searchAgain']).toBe(true);
  });
});
