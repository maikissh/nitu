import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  afterRenderEffect,
  computed,
  inject,
  linkedSignal,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';

import { DataStore } from '../../../../data/data-store';
import { Issue, IssueDestination } from '../../../../data/issues/github-issues';
import { hasEveryColumn } from '../../../../data/issues/issue-board';
import { AgentId, IssueBoard } from '../../../../data/models';
import { originalProject } from '../../../../data/projects/worktrees/original-project';
import { openWebLink } from '../../../../data/terminals/session/web-links';
import { Button } from '../../../../shared/button/button';
import { ContextMenu, MenuItem } from '../../../../shared/context-menu/context-menu';
import { Dialog } from '../../../../shared/dialog/dialog';
import { Icon } from '../../../../shared/icon/icon';
import { failureText } from '../../../../texts/failures';
import { texts } from '../../../../texts/texts';
import { WorktreeForm } from '../../../projects/components/worktree-form/worktree-form';
import { WorktreeTask } from '../../../projects/logic/worktrees/worktree-task';
import { TerminalSessions } from '../../../terminals/logic/sessions/terminal-sessions';
import { IssueGroupKind, groupIssues } from '../../logic/issue-groups';
import { IssueActions, IssueProblem, issueProblemText } from '../../logic/issue-actions';
import { ProjectIssues } from '../../logic/project-issues';
import { GithubAccess } from '../github-access/github-access';
import { IssueBoardDialog } from '../issue-board-dialog/issue-board-dialog';
import { IssueForm, IssueTarget } from '../issue-form/issue-form';
import { buildIssueBranchName } from './issues-list-branch';
import { issuesListKeyAction } from './issues-list-keys';
import { buildIssueRows } from './issues-list-rows';

interface Finishing {
  project: string;
  destination: IssueDestination;
  issue: Issue;
}

interface AgentMenu {
  x: number;
  y: number;
  items: MenuItem[];
  choose: (agent: AgentId) => Promise<void>;
}

@Component({
  selector: 'nt-issues-list',
  imports: [
    Button,
    ContextMenu,
    Dialog,
    GithubAccess,
    Icon,
    IssueBoardDialog,
    IssueForm,
    WorktreeForm,
  ],
  templateUrl: './issues-list.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'l-flex l-flex--column l-flex--fill l-flex--gap-2' },
})
export class IssuesList {
  private readonly store = inject(DataStore);
  private readonly issues = inject(ProjectIssues);
  private readonly sessions = inject(TerminalSessions);
  private readonly actions = inject(IssueActions);
  private readonly injector = inject(Injector);
  private readonly list = viewChild<ElementRef<HTMLElement>>('list');
  private readonly folded = signal<ReadonlySet<IssueGroupKind>>(new Set<IssueGroupKind>(['done']));
  private readonly opened = signal<ReadonlySet<string>>(new Set());
  private anchor: { root: string; id: string; offset: number } | null = null;
  private revealing: string | null = null;

  readonly agentSettingsChosen = output<void>();

  protected readonly texts = texts;
  protected readonly problemText = issueProblemText;
  protected readonly failureText = failureText;
  protected readonly working = this.actions.working;
  protected readonly menu = signal<AgentMenu | null>(null);
  protected readonly worktreeStart = signal<{ project: string; task: WorktreeTask } | null>(null);
  protected readonly finishing = signal<Finishing | null>(null);
  protected readonly finishFailure = signal<IssueProblem | null>(null);
  protected readonly root = this.issues.root;
  protected readonly stored = this.issues.stored;
  protected readonly state = this.issues.current;
  protected readonly loading = this.issues.loading;
  protected readonly choosing = signal<string | null>(null);
  protected readonly creating = signal<IssueTarget | null>(null);
  protected readonly saveFailed = linkedSignal({ source: this.root, computation: () => false });
  protected readonly title = computed(() => this.state()?.board?.title ?? this.stored()?.title ?? null);
  protected readonly unboarded = computed(() => (this.stored() ? null : (this.state()?.repository ?? null)));
  protected readonly columnsMissing = computed(() => {
    const stored = this.stored();
    const board = this.state()?.board;
    return !!stored && !!board && !hasEveryColumn(stored, board.field?.options ?? []);
  });
  protected readonly target = computed<IssueTarget | null>(() => {
    const project = this.root();
    const stored = this.stored();
    const state = this.state();
    const field = state?.board?.field;
    return project !== null && stored && state?.repository && field && !state.problem && !this.columnsMissing()
      ? {
          project,
          repository: state.repository,
          destination: { board: stored.id, field: field.id, column: stored.todo },
        }
      : null;
  });
  protected readonly rows = computed(() => {
    const stored = this.stored();
    const board = this.state()?.board;
    return stored && board
      ? buildIssueRows(groupIssues(board.issues, stored, board.field?.options ?? []), this.folded(), this.opened())
      : [];
  });
  protected readonly notice = computed(() => {
    const notice = this.actions.notice();
    if (notice?.project !== this.root()) {
      return null;
    }
    const { problem } = notice;
    const failure = this.state()?.failure;
    return problem.kind === 'external' && failure && failureText(problem.error) === failureText(failure)
      ? null
      : notice;
  });
  private readonly chosen = linkedSignal<string | null, string | null>({
    source: this.root,
    computation: () => null,
  });
  protected readonly cursorIndex = linkedSignal<
    { rows: ReturnType<typeof buildIssueRows>; chosen: string | null },
    number
  >({
    source: () => ({ rows: this.rows(), chosen: this.chosen() }),
    computation: ({ rows, chosen }, previous) => {
      const found = rows.findIndex((row) => row.id === chosen);
      return found >= 0 ? found : Math.max(Math.min(previous?.value ?? 0, rows.length - 1), 0);
    },
  });

  constructor() {
    afterRenderEffect(() => {
      this.rows();
      untracked(() => {
        this.restoreScroll();
        this.reveal();
      });
    });
  }

  focus(): void {
    this.list()?.nativeElement.focus();
  }

  protected recheck(): void {
    void this.issues.load(true);
  }

  protected chooseBoard(): void {
    this.choosing.set(this.root());
  }

  protected showCreated({ project, destination }: IssueTarget, issue: Issue): void {
    this.creating.set(null);
    if (this.root() === project && this.stored()?.id === destination.board) {
      this.folded.update((folded) => new Set([...folded].filter((kind) => kind !== 'todo')));
      this.revealing = `issue-${issue.number}`;
      this.chosen.set(this.revealing);
    }
    this.issues.add(project, destination.board, issue);
  }

  protected closeForm(): void {
    this.creating.set(null);
    void this.issues.load();
  }

  protected async keepBoard(project: string, board: IssueBoard): Promise<void> {
    this.choosing.set(null);
    this.saveFailed.set(!(await this.store.setIssueBoard(project, board)));
    void this.issues.load();
  }

  protected openTerminal(command: string): void {
    const root = this.root();
    if (root !== null) {
      void this.sessions.runCommand(root, {
        id: crypto.randomUUID(),
        label: 'gh auth',
        command,
        enter: false,
        project: null,
      });
    }
  }

  protected async requestStart(issue: Issue, event: Event): Promise<void> {
    const target = this.target();
    const doing = this.stored()?.doing;
    if (target && doing) {
      const destination = { ...target.destination, column: doing };
      await this.withAgent(target.project, issue, event, (agent) =>
        this.actions.start(target.project, destination, issue, agent),
      );
    }
  }

  protected async requestAgent(issue: Issue, event: Event): Promise<void> {
    const project = this.root();
    if (project !== null) {
      await this.withAgent(project, issue, event, (agent) =>
        this.actions.openAgent(project, issue, agent),
      );
    }
  }

  protected async requestWorktree(issue: Issue, event: Event): Promise<void> {
    const target = this.target();
    const doing = this.stored()?.doing;
    if (!target || !doing || this.working() !== null) {
      return;
    }
    const project = originalProject(this.store.projects(), target.project)?.path;
    if (project === undefined) {
      return;
    }
    const destination = { ...target.destination, column: doing };
    await this.withAgent(target.project, issue, event, async (agent) => {
      this.worktreeStart.set({
        project,
        task: {
          name: buildIssueBranchName(issue),
          start: (path) => this.actions.startInWorktree(path, destination, issue, agent),
        },
      });
    });
  }

  protected showWorktree(): void {
    this.worktreeStart.set(null);
    afterNextRender(
      () => {
        const tab = this.store.activeProject()?.activeTab;
        if (tab) {
          this.sessions.focus(tab);
        }
      },
      { injector: this.injector },
    );
  }

  protected chooseAgent(id: string): void {
    const menu = this.menu();
    this.menu.set(null);
    void menu?.choose(id as AgentId);
  }

  protected requestFinish(issue: Issue): void {
    const target = this.target();
    const done = this.stored()?.done;
    if (target && done && this.working() === null) {
      this.finishFailure.set(null);
      this.finishing.set({
        project: target.project,
        destination: { ...target.destination, column: done },
        issue,
      });
    }
  }

  protected async confirmFinish(): Promise<void> {
    const finishing = this.finishing();
    if (!finishing || this.working() !== null) {
      return;
    }
    this.finishFailure.set(null);
    const { project, destination, issue } = finishing;
    const failure = await this.actions.finish(project, destination, issue);
    if (failure === null) {
      this.finishing.set(null);
      this.focus();
    } else {
      this.finishFailure.set(failure);
    }
  }

  protected closeFinish(): void {
    if (this.working() === null) {
      this.finishing.set(null);
    }
  }

  protected dismissNotice(): void {
    this.actions.dismiss();
  }

  protected view(issue: Issue): void {
    void openWebLink(issue.url).catch(() => undefined);
  }

  protected onClick(index: number): void {
    this.chosen.set(this.rows()[index].id);
    this.toggle(index);
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.target !== event.currentTarget || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) {
      return;
    }
    const action = issuesListKeyAction(this.rows(), this.cursorIndex(), event.key);
    if (!action) {
      return;
    }
    event.preventDefault();
    const { id } = this.rows()[action.index];
    this.chosen.set(id);
    if (action.kind === 'toggle') {
      this.toggle(action.index);
    }
    this.list()?.nativeElement.querySelector(`#issues-list-${id}`)?.scrollIntoView?.({ block: 'nearest' });
  }

  protected onScroll(): void {
    const element = this.list()!.nativeElement;
    const top = element.getBoundingClientRect().top;
    const first = [...element.querySelectorAll('[role="treeitem"]')].find(
      (row) => row.getBoundingClientRect().bottom > top,
    );
    this.anchor = first
      ? { root: this.root() ?? '', id: first.id, offset: first.getBoundingClientRect().top - top }
      : null;
  }

  private async withAgent(
    project: string,
    issue: Issue,
    event: Event,
    choose: AgentMenu['choose'],
  ): Promise<void> {
    if (this.working() !== null) {
      return;
    }
    const { left, bottom } = (event.currentTarget as Element).getBoundingClientRect();
    this.menu.set(null);
    const agents = await this.actions.findAgents(project, issue);
    if (agents.length === 1) {
      await choose(agents[0].id);
    } else if (agents.length > 1) {
      const items = agents.map(({ id, name, icon }) => ({ id, label: name, icon }));
      this.menu.set({ x: left, y: bottom, items, choose });
    }
  }

  private restoreScroll(): void {
    const element = this.list()?.nativeElement;
    if (!element || !this.anchor || this.anchor.root !== this.root() || element.scrollTop === 0) {
      return;
    }
    const row = element.querySelector(`#${this.anchor.id}`);
    if (row) {
      element.scrollTop +=
        row.getBoundingClientRect().top - element.getBoundingClientRect().top - this.anchor.offset;
    }
  }

  private reveal(): void {
    const row = this.list()?.nativeElement.querySelector(`#issues-list-${this.revealing}`);
    if (row) {
      this.revealing = null;
      this.focus();
      row.scrollIntoView?.({ block: 'nearest' });
    }
  }

  private toggle(index: number): void {
    const row = this.rows()[index];
    if (row.kind === 'group') {
      this.folded.update((folded) => toggled(folded, row.group));
    } else {
      this.opened.update((opened) => toggled(opened, row.issue.url));
    }
  }
}

function toggled<T>(set: ReadonlySet<T>, value: T): ReadonlySet<T> {
  const next = new Set(set);
  if (!next.delete(value)) {
    next.add(value);
  }
  return next;
}
