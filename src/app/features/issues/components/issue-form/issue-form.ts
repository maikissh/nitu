import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, output, signal } from '@angular/core';

import {
  GithubProblem,
  Issue,
  IssueDestination,
  IssueKind,
  Placement,
  Repository,
  createGithubIssue,
  placeGithubIssue,
  readGithubAccess,
} from '../../../../data/issues/github-issues';
import { openWebLink } from '../../../../data/terminals/session/web-links';
import { isCommandKeyHeld } from '../../../../data/values/shortcuts/command-key';
import { systemFor } from '../../../../data/values/system/system';
import { Button } from '../../../../shared/button/button';
import { Dialog } from '../../../../shared/dialog/dialog';
import { Icon } from '../../../../shared/icon/icon';
import { failureText } from '../../../../texts/failures';
import { texts } from '../../../../texts/texts';
import { GithubAccess } from '../github-access/github-access';
import { validateIssueForm } from './issue-form-validation';

export interface IssueTarget {
  project: string;
  repository: Repository;
  destination: IssueDestination;
}

interface Unplaced {
  id: string;
  issue: Issue;
  item: string | null;
  failure: unknown;
}

type Failure = { kind: 'error'; error: unknown } | { kind: 'unsure'; reason: unknown };

const KINDS: readonly IssueKind[] = ['feature', 'bug'];

@Component({
  selector: 'nt-issue-form',
  imports: [Button, Dialog, GithubAccess, Icon],
  templateUrl: './issue-form.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IssueForm {
  readonly target = input.required<IssueTarget>();
  readonly created = output<Issue>();
  readonly closed = output<void>();

  private readonly system = systemFor(navigator.userAgent);
  protected readonly texts = texts;
  protected readonly reasonText = failureText;
  protected readonly kinds = KINDS;
  protected readonly title = signal('');
  protected readonly body = signal('');
  protected readonly kind = signal<IssueKind>('feature');
  protected readonly working = signal(false);
  protected readonly discarding = signal(false);
  protected readonly problem = signal<GithubProblem | null>(null);
  protected readonly failure = signal<Failure | null>(null);
  protected readonly unplaced = signal<Unplaced | null>(null);
  private readonly submitted = signal(false);
  private doubtful = false;
  private destroyed = false;

  private readonly validation = computed(() => validateIssueForm({ title: this.title() }));
  protected readonly complete = computed(() => !this.working() && this.validation().titleError === null);
  protected readonly titleError = computed(() =>
    this.submitted() || this.title().trim() ? this.validation().titleError : null,
  );

  protected readonly failureText = computed(() => {
    const failure = this.failure();
    if (!failure) {
      return null;
    }
    return failure.kind === 'error'
      ? failureText(failure.error)
      : texts().issues.unsureCreation(failureText(failure.reason));
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => (this.destroyed = true));
  }

  protected close(): void {
    if (this.working()) {
      return;
    }
    if (!this.unplaced() && (this.title().trim() || this.body().trim())) {
      this.discarding.set(true);
    } else {
      this.closed.emit();
    }
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.close();
      return;
    }
    if (event.key === 'Enter' && isCommandKeyHeld(event, this.system)) {
      event.preventDefault();
      if (!this.unplaced() && !this.discarding()) {
        void this.create();
      }
    }
  }

  protected async create(): Promise<void> {
    this.submitted.set(true);
    if (!this.complete()) {
      return;
    }
    const draft = { title: this.title().trim(), body: this.body(), kind: this.kind() };
    await this.run(async () => {
      const { project, destination } = this.target();
      this.problem.set(null);
      const answer = await createGithubIssue(project, destination, draft, this.doubtful);
      if (answer.status !== 'ready') {
        this.problem.set(answer.status);
        return;
      }
      const creation = answer.value;
      if (creation.result === 'unknown') {
        this.doubtful = true;
        this.failure.set({ kind: 'unsure', reason: creation.message });
        return;
      }
      this.settle(creation.id, creation.issue, creation.placement);
    });
  }

  protected async retry(): Promise<void> {
    const pending = this.unplaced();
    if (!pending || this.working()) {
      return;
    }
    await this.run(async () => {
      const { project, destination } = this.target();
      this.problem.set(null);
      const answer = await placeGithubIssue(project, destination, pending.id, pending.item);
      if (answer.status !== 'ready') {
        this.problem.set(answer.status);
        return;
      }
      this.settle(pending.id, pending.issue, answer.value);
    });
  }

  protected async recheck(): Promise<void> {
    if (this.working()) {
      return;
    }
    await this.run(async () => {
      const answer = await readGithubAccess(this.target().project, true);
      this.problem.set(answer.status === 'ready' ? null : answer.status);
    });
  }

  protected view(issue: Issue): void {
    void openWebLink(issue.url).catch(() => undefined);
  }

  private settle(id: string, issue: Issue, { item, failure }: Placement): void {
    if (failure !== null) {
      this.unplaced.set({ id, issue, item, failure });
    } else if (!this.destroyed) {
      this.created.emit(issue);
    }
  }

  private async run(work: () => Promise<void>): Promise<void> {
    this.working.set(true);
    this.failure.set(null);
    try {
      await work();
    } catch (error) {
      this.failure.set({ kind: 'error', error });
    } finally {
      this.working.set(false);
    }
  }
}
