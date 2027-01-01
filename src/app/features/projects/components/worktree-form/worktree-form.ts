import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  OnInit,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';

import { ProjectsStore } from '../../../../data/store/projects-store';
import { projectName } from '../../../../data/projects/list/project-name';
import { findProject } from '../../../../data/projects/list/projects';
import {
  Branches,
  NewWorktree,
  WorktreeBranch,
  addWorktree,
  readBranches,
} from '../../../../data/projects/worktrees/git-worktrees';
import { isCommandKeyHeld } from '../../../../data/values/shortcuts/command-key';
import { systemFor } from '../../../../data/values/system/system';
import { Button } from '../../../../shared/button/button';
import { Dialog } from '../../../../shared/dialog/dialog';
import { Icon } from '../../../../shared/icon/icon';
import { Select } from '../../../../shared/select/select';
import { SelectOption } from '../../../../shared/select/select-navigation';
import { failureText } from '../../../../texts/failures';
import { texts } from '../../../../texts/texts';
import { ProjectWorktrees } from '../../logic/worktrees/project-worktrees';
import { WorktreeStep, WorktreeTask } from '../../logic/worktrees/worktree-task';
import {
  branchKey,
  buildWorktreePath,
  defaultBaseKey,
  freeBranches,
  normalizeBranchName,
} from './worktree-form-choices';

@Component({
  selector: 'nt-worktree-form',
  imports: [Button, Dialog, Icon, Select],
  templateUrl: './worktree-form.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WorktreeForm implements OnInit {
  private readonly projectsStore = inject(ProjectsStore);
  private readonly worktrees = inject(ProjectWorktrees);
  private readonly injector = inject(Injector);
  private readonly system = systemFor(navigator.userAgent);
  private readonly closeButton = viewChild<string, ElementRef<HTMLElement>>('closeButton', { read: ElementRef });
  private readonly retryButton = viewChild<string, ElementRef<HTMLElement>>('retryButton', { read: ElementRef });

  readonly project = input.required<string>();
  readonly task = input<WorktreeTask | null>(null);
  readonly created = output<void>();
  readonly closed = output<void>();

  protected readonly texts = texts;
  protected readonly selected = signal('');
  protected readonly existing = signal(false);
  protected readonly name = signal('');
  protected readonly working = signal(false);
  protected readonly failure = signal<unknown>(null);
  protected readonly outcome = signal<WorktreeStep | null>(null);
  private readonly answer = signal<Branches | null>(null);
  private readonly chosenBranch = signal('');
  private readonly chosenBase = signal<string | null>(null);

  private readonly repository = computed(() => {
    const answer = this.answer();
    return answer?.status === 'ok' ? answer : null;
  });

  protected readonly projectOptions = computed<SelectOption[]>(() =>
    this.projectsStore
      .projects()
      .filter((project) => project.worktreeOf === undefined)
      .map((project) => ({ value: project.path, label: projectName(project.path, project) })),
  );

  protected readonly problem = computed(() => {
    switch (this.answer()?.status) {
      case 'noGit':
        return texts().failures.programMissing({ program: 'git' });
      case 'noRepository':
        return texts().failures.notARepository;
      case 'noCommits':
        return texts().failures.repositoryWithoutCommits;
      default:
        return null;
    }
  });

  private readonly free = computed(() => freeBranches(this.repository()?.branches ?? []));
  protected readonly noFreeBranches = computed(() => !!this.repository() && !this.free().length);
  private readonly existingBranch = computed(
    () => this.free().find((branch) => branchKey(branch) === this.chosenBranch()) ?? null,
  );
  protected readonly branchValue = computed(() => {
    const branch = this.existingBranch();
    return branch ? branchKey(branch) : '';
  });
  protected readonly branchOptions = computed<SelectOption[]>(() => [
    ...(this.existingBranch() ? [] : [{ value: '', label: texts().projects.worktreeForm.chooseBranch, disabled: true }]),
    ...this.free().map((branch) => ({ value: branchKey(branch), label: branch.name })),
  ]);

  protected readonly baseValue = computed(() => {
    const repository = this.repository();
    return repository
      ? (this.chosenBase() ?? defaultBaseKey(repository.branches, repository.current))
      : '';
  });
  private readonly base = computed(
    () => this.repository()?.branches.find((branch) => branchKey(branch) === this.baseValue()) ?? null,
  );
  protected readonly baseOptions = computed<SelectOption[]>(() => [
    ...(this.base() ? [] : [{ value: '', label: texts().projects.worktreeForm.chooseBase, disabled: true }]),
    ...(this.repository()?.branches ?? []).map((branch) => ({ value: branchKey(branch), label: branch.name })),
  ]);

  protected readonly branch = computed(() =>
    this.existing() ? (this.existingBranch()?.local ?? '') : normalizeBranchName(this.name()),
  );
  protected readonly folder = computed(() => {
    const repository = this.repository();
    return repository && this.branch() ? buildWorktreePath(repository.folder, this.branch()) : null;
  });

  private readonly request = computed<WorktreeBranch | null>(() => {
    if (!this.repository() || !this.branch()) {
      return null;
    }
    if (this.existing()) {
      const { name, remote } = this.existingBranch()!;
      return { kind: remote ? 'remote' : 'local', name };
    }
    const base = this.base();
    return base && { kind: 'new', name: this.branch(), base: { name: base.name, remote: base.remote } };
  });
  protected readonly complete = computed(() => !this.working() && this.request() !== null);

  protected readonly failureText = computed(() => {
    const failure = this.failure();
    return failure === null ? null : failureText(failure);
  });

  ngOnInit(): void {
    this.name.set(this.task()?.name ?? '');
    this.chooseProject(this.project());
  }

  protected chooseProject(path: string): void {
    this.selected.set(path);
    this.answer.set(null);
    this.failure.set(null);
    this.chosenBranch.set('');
    this.chosenBase.set(null);
    void this.load(path);
  }

  protected chooseKind(existing: boolean): void {
    this.existing.set(existing);
    this.failure.set(null);
  }

  protected chooseBranch(key: string): void {
    this.chosenBranch.set(key);
    this.failure.set(null);
  }

  protected chooseBase(key: string): void {
    this.chosenBase.set(key);
    this.failure.set(null);
  }

  protected write(name: string): void {
    this.name.set(name);
    this.failure.set(null);
  }

  protected close(): void {
    if (this.working()) {
      return;
    }
    if (this.outcome()) {
      this.created.emit();
    } else {
      this.closed.emit();
    }
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.close();
    } else if (event.key === 'Enter' && isCommandKeyHeld(event, this.system)) {
      event.preventDefault();
      void this.create();
    }
  }

  protected async create(): Promise<void> {
    const request = this.request();
    if (!request || !this.complete() || this.outcome()) {
      return;
    }
    const project = this.selected();
    this.working.set(true);
    this.failure.set(null);
    let added: NewWorktree;
    try {
      added = await addWorktree(project, request);
    } catch (error) {
      this.failure.set(error);
      this.working.set(false);
      return;
    }
    const step = await this.open(project, added);
    void this.worktrees.refresh();
    this.finish(step);
  }

  protected async retry(): Promise<void> {
    const retry = this.outcome()?.retry;
    if (!retry || this.working()) {
      return;
    }
    this.working.set(true);
    this.finish(await retry());
  }

  private finish(step: WorktreeStep): void {
    this.working.set(false);
    if (step.messages.length || step.retry) {
      this.outcome.set(step);
      this.focusOutcomeAction();
    } else {
      this.created.emit();
    }
  }

  private focusOutcomeAction(): void {
    afterNextRender(() => (this.retryButton() ?? this.closeButton())?.nativeElement.focus(), {
      injector: this.injector,
    });
  }

  private async load(project: string): Promise<void> {
    try {
      const answer = await readBranches(project);
      if (this.selected() === project) {
        this.answer.set(answer);
      }
    } catch (error) {
      if (this.selected() === project) {
        this.failure.set(error);
      }
    }
  }

  private async open(project: string, { worktree, notCopied }: NewWorktree): Promise<WorktreeStep> {
    const form = texts().projects.worktreeForm;
    const warnings = notCopied.length
      ? [form.notCopied, ...notCopied.map(({ path, cause }) => `${path}: ${failureText(cause)}`)]
      : [];
    const loose = this.worktrees.cards().get(project)?.[0]?.main === false;
    const saved = loose
      ? await this.projectsStore.addProject(worktree.path)
      : await this.projectsStore.openWorktree(project, worktree.path);
    const path = findProject(this.projectsStore.projects(), worktree.path)?.path;
    if (!saved || path === undefined) {
      return { messages: [...warnings, form.notSaved], retry: null };
    }
    const task = this.task();
    if (task) {
      return withWarnings(warnings, await task.start(path));
    }
    return { messages: warnings, retry: null };
  }
}

function withWarnings(warnings: readonly string[], { messages, retry }: WorktreeStep): WorktreeStep {
  return {
    messages: [...warnings, ...messages],
    retry: retry && (async () => withWarnings(warnings, await retry())),
  };
}
