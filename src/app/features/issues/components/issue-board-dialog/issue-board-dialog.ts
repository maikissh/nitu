import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  booleanAttribute,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';

import {
  Board,
  GithubProblem,
  Repository,
  createGithubBoard,
  linkGithubBoard,
  readGithubBoards,
} from '../../../../data/issues/github-issues';
import { ISSUE_COLUMN_KEYS, IssueColumns, matchColumns } from '../../../../data/issues/issue-board';
import { IssueBoard } from '../../../../data/models';
import { Button } from '../../../../shared/button/button';
import { Dialog } from '../../../../shared/dialog/dialog';
import { Icon } from '../../../../shared/icon/icon';
import { Select } from '../../../../shared/select/select';
import { SelectOption } from '../../../../shared/select/select-navigation';
import { failureText } from '../../../../texts/failures';
import { texts } from '../../../../texts/texts';
import { GithubAccess } from '../github-access/github-access';
import { NEW_BOARD, blockedReason, pickedColumns } from './issue-board-dialog-choice';

type Failure = { kind: 'error'; error: unknown } | { kind: 'not-linked'; title: string; reason: unknown };

@Component({
  selector: 'nt-issue-board-dialog',
  imports: [Button, Dialog, GithubAccess, Icon, Select],
  templateUrl: './issue-board-dialog.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IssueBoardDialog implements OnInit {
  readonly project = input.required<string>();
  readonly current = input<IssueBoard | null>(null);
  readonly deferred = input(false, { transform: booleanAttribute });
  readonly chosen = output<IssueBoard>();
  readonly closed = output<void>();

  protected readonly columnKeys = ISSUE_COLUMN_KEYS;
  protected readonly texts = texts;
  protected readonly newBoard = NEW_BOARD;
  protected readonly blockedReason = blockedReason;
  protected readonly loading = signal(true);
  protected readonly working = signal(false);
  protected readonly problem = signal<GithubProblem | null>(null);
  protected readonly failure = signal<Failure | null>(null);
  protected readonly publicBoard = signal<string | null>(null);
  protected readonly unlinked = signal<string | null>(null);
  protected readonly repository = signal<Repository | null>(null);
  protected readonly boards = signal<Board[]>([]);
  protected readonly selected = signal<string | null>(null);
  protected readonly name = signal('');
  private readonly picked = signal<Partial<IssueColumns>>({});
  private destroyed = false;

  protected readonly failureText = computed(() => {
    const failure = this.failure();
    if (!failure) {
      return null;
    }
    return failure.kind === 'error'
      ? failureText(failure.error)
      : texts().issues.boardNotLinked(failure.title, failureText(failure.reason));
  });
  protected readonly board = computed(() => this.boards().find(({ id }) => id === this.selected()) ?? null);
  protected readonly options = computed(() => this.board()?.field?.options ?? []);
  protected readonly asksColumns = computed(() => !!this.board() && !matchColumns(this.options()));
  protected readonly columns = computed(() => matchColumns(this.options()) ?? this.picked());
  protected readonly columnOptions = computed(
    () =>
      Object.fromEntries(
        ISSUE_COLUMN_KEYS.map((key) => [
          key,
          [
            { value: '', label: texts().issues.chooseColumn },
            ...this.options().map(({ id, name }) => ({ value: id, label: name, disabled: this.isTaken(key, id) })),
          ],
        ]),
      ) as Record<keyof IssueColumns, SelectOption[]>,
  );
  protected readonly complete = computed(() => {
    if (this.working()) {
      return false;
    }
    if (this.selected() === NEW_BOARD) {
      return this.name().trim() !== '';
    }
    const board = this.board();
    const { todo, doing, done } = this.columns();
    return !!board && !blockedReason(board) && !!todo && !!doing && !!done;
  });
  protected readonly action = computed(() => {
    if (this.selected() === NEW_BOARD) {
      return texts().issues.createAndChoose;
    }
    const board = this.board();
    if (!board || board.linked) {
      return texts().settings.projects.choose;
    }
    return this.unlinked() === board.id ? texts().issues.retryLink : texts().issues.linkAndChoose;
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => (this.destroyed = true));
  }

  ngOnInit(): void {
    void this.load(false);
  }

  protected async load(searchAgain: boolean): Promise<void> {
    this.loading.set(true);
    this.failure.set(null);
    try {
      const answer = await readGithubBoards(this.project(), searchAgain);
      if (answer.status !== 'ready') {
        this.problem.set(answer.status);
        return;
      }
      this.problem.set(null);
      this.repository.set(answer.repository);
      this.boards.set(answer.value);
      this.name.set(answer.repository.name);
      const current = answer.value.find(({ id }) => id === this.current()?.id);
      if (current && !blockedReason(current)) {
        this.select(current.id);
      } else if (!answer.value.length) {
        this.select(NEW_BOARD);
      }
    } catch (error) {
      this.problem.set(null);
      this.failure.set({ kind: 'error', error });
    } finally {
      this.loading.set(false);
    }
  }

  protected select(id: string): void {
    this.selected.set(id);
    this.picked.set(pickedColumns(id === this.current()?.id ? this.current() : null, this.options()));
  }

  protected pick(key: keyof IssueColumns, id: string): void {
    this.picked.update((picked) => ({ ...picked, [key]: id || undefined }));
  }

  private isTaken(key: keyof IssueColumns, id: string): boolean {
    return ISSUE_COLUMN_KEYS.some((other) => other !== key && this.columns()[other] === id);
  }

  protected async confirm(): Promise<void> {
    if (!this.complete()) {
      return;
    }
    this.working.set(true);
    this.failure.set(null);
    this.publicBoard.set(null);
    try {
      if (this.selected() === NEW_BOARD) {
        await this.create();
      } else {
        await this.link();
      }
    } catch (error) {
      this.failure.set({ kind: 'error', error });
    } finally {
      this.working.set(false);
    }
  }

  private async create(): Promise<void> {
    const answer = await createGithubBoard(this.project(), this.name());
    if (answer.status !== 'ready') {
      this.problem.set(answer.status);
      return;
    }
    const { board, linkFailure, public: isPublic } = answer.value;
    this.boards.update((boards) => [board, ...boards]);
    this.select(board.id);
    if (linkFailure !== null) {
      this.unlinked.set(board.id);
      this.failure.set({ kind: 'not-linked', title: board.title, reason: linkFailure });
    } else if (isPublic) {
      this.publicBoard.set(board.title);
    } else {
      this.emit(board);
    }
  }

  private async link(): Promise<void> {
    const board = this.board()!;
    if (!board.linked) {
      const answer = await linkGithubBoard(this.project(), board.id);
      if (answer.status !== 'ready') {
        this.problem.set(answer.status);
        return;
      }
      this.boards.update((boards) =>
        boards.map((other) => (other.id === board.id ? { ...other, linked: true } : other)),
      );
    }
    this.emit(board);
  }

  private emit({ id, title }: Board): void {
    const { todo, doing, done } = this.columns();
    if (!this.destroyed && todo && doing && done) {
      this.chosen.emit({ id, title, todo, doing, done });
    }
  }
}
