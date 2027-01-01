import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';

import { ProjectsStore } from '../../../data/store/projects-store';
import {
  BoardIssues,
  GithubProblem,
  Issue,
  Repository,
  readBoardIssues,
  readGithubAccess,
} from '../../../data/issues/github-issues';
import { PanelView } from '../../projects/logic/navigation/panel-view';

export interface IssuesState {
  problem: GithubProblem | null;
  repository: Repository | null;
  board: BoardIssues | null;
  missing: boolean;
  failure: unknown;
}

function keyOf(root: string | null, board: string | undefined): string {
  return `${root}\n${board ?? ''}`;
}

@Injectable({ providedIn: 'root' })
export class ProjectIssues {
  private readonly projectsStore = inject(ProjectsStore);
  private readonly panel = inject(PanelView);
  private readonly states = signal<ReadonlyMap<string, IssuesState>>(new Map());
  private readonly running = signal<ReadonlySet<string>>(new Set());

  private readonly unlisted = new Map<string, Issue[]>();
  private readonly outdated = new Set<string>();

  readonly root = computed(() => this.projectsStore.activeProject()?.path ?? null);
  readonly stored = computed(() => this.projectsStore.activeOriginal()?.issueBoard ?? null);
  private readonly key = computed(() => keyOf(this.root(), this.stored()?.id));
  private readonly open = computed(
    () => this.panel.view() === 'issues' && !this.projectsStore.hiddenPanels().includes('files'),
  );
  readonly current = computed(() => this.states().get(this.key()) ?? null);
  readonly loading = computed(() => this.running().has(this.key()));

  constructor() {
    effect(() => {
      this.key();
      if (this.open()) {
        untracked(() => void this.load());
      }
    });
    const onFocus = () => void this.load();
    window.addEventListener('focus', onFocus);
    inject(DestroyRef).onDestroy(() => window.removeEventListener('focus', onFocus));
  }

  add(root: string, board: string, issue: Issue): void {
    const key = keyOf(root, board);
    this.unlisted.set(key, [...(this.unlisted.get(key) ?? []), issue]);
    const state = this.states().get(key);
    if (state) {
      this.keep(key, state);
    }
    void this.load();
  }

  async reload(): Promise<void> {
    if (this.running().has(this.key())) {
      this.outdated.add(this.key());
      return;
    }
    await this.load();
  }

  async load(searchAgain = false): Promise<void> {
    const root = this.root();
    const board = this.stored();
    const key = this.key();
    if (!this.open() || root === null || this.running().has(key)) {
      return;
    }
    this.running.update((running) => new Set(running).add(key));
    try {
      const state = await this.read(root, board?.id ?? null, searchAgain);
      if (key === this.key()) {
        this.keep(key, state);
      }
    } catch (error) {
      if (key === this.key()) {
        const previous = this.states().get(key);
        this.keep(key, {
          problem: null,
          repository: previous?.repository ?? null,
          board: previous?.board ?? null,
          missing: previous?.missing ?? false,
          failure: error,
        });
      }
    } finally {
      this.running.update((running) => new Set([...running].filter((other) => other !== key)));
      if (this.outdated.delete(key)) {
        void this.load();
      }
    }
  }

  private async read(root: string, board: string | null, searchAgain: boolean): Promise<IssuesState> {
    const empty = { problem: null, repository: null, board: null, missing: false, failure: null };
    if (board === null) {
      const answer = await readGithubAccess(root, searchAgain);
      return answer.status === 'ready'
        ? { ...empty, repository: answer.repository }
        : { ...empty, problem: answer.status };
    }
    const answer = await readBoardIssues(root, board, searchAgain);
    return answer.status === 'ready'
      ? { ...empty, repository: answer.repository, board: answer.value, missing: answer.value === null }
      : { ...empty, problem: answer.status };
  }

  private keep(key: string, state: IssuesState): void {
    this.states.update((states) => new Map(states).set(key, this.withUnlisted(key, state)));
  }

  private withUnlisted(key: string, state: IssuesState): IssuesState {
    const unlisted = this.unlisted.get(key);
    if (!unlisted || !state.board) {
      return state;
    }
    const { issues } = state.board;
    const listed = new Set(issues.filter(({ status }) => status !== null).map(({ url }) => url));
    const waiting = unlisted.filter(({ url }) => !listed.has(url));
    this.unlisted.set(key, waiting);
    const urls = new Set(waiting.map(({ url }) => url));
    return {
      ...state,
      board: { ...state.board, issues: [...issues.filter(({ url }) => !urls.has(url)), ...waiting] },
    };
  }
}
