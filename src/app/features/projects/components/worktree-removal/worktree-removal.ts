import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnInit,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';

import { DataStore } from '../../../../data/data-store';
import { DraftsStore } from '../../../../data/store/drafts-store';
import { ProjectsStore } from '../../../../data/store/projects-store';
import { readChangeList } from '../../../../data/files/git/git-changes';
import { terminalsInFolder } from '../../../../data/projects/folders/folder-processes';
import { folderExists } from '../../../../data/projects/folders/project-folders';
import { findProject } from '../../../../data/projects/list/projects';
import {
  readWorktrees,
  removeWorktree,
  worktreeHasSubmodules,
} from '../../../../data/projects/worktrees/git-worktrees';
import { isTerminalTab } from '../../../../data/projects/workspace/tab-kinds';
import { Button } from '../../../../shared/button/button';
import { Dialog } from '../../../../shared/dialog/dialog';
import { Icon } from '../../../../shared/icon/icon';
import { failureText } from '../../../../texts/failures';
import { texts } from '../../../../texts/texts';
import { FolderClosing } from '../../logic/folders/folder-closing';
import { ProjectWorktrees } from '../../logic/worktrees/project-worktrees';
import { findWorktree } from '../../logic/worktrees/worktree-cards';
import {
  RemovalReading,
  changeKeys,
  discardsSomething,
  needsAskingAgain,
  needsForce,
} from './worktree-removal-reading';

@Component({
  selector: 'nt-worktree-removal',
  imports: [Button, Dialog, Icon],
  templateUrl: './worktree-removal.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WorktreeRemoval implements OnInit {
  private readonly store = inject(DataStore);
  private readonly projectsStore = inject(ProjectsStore);
  private readonly draftsStore = inject(DraftsStore);
  private readonly closing = inject(FolderClosing);
  private readonly worktrees = inject(ProjectWorktrees);
  private readonly cancel = viewChild.required('cancelButton', { read: ElementRef });

  readonly project = input.required<string>();
  readonly path = input.required<string>();
  readonly removed = output<void>();
  readonly closed = output<void>();

  protected readonly texts = texts;
  protected readonly reading = signal<RemovalReading | null>(null);
  protected readonly working = signal(false);
  protected readonly changed = signal(false);
  private readonly failure = signal<unknown>(null);
  private readonly unsaved = signal(false);

  protected readonly heading = computed(() =>
    this.reading()?.kind === 'forget'
      ? texts().projects.removeFromList
      : texts().projects.worktreeRemoval.title,
  );
  protected readonly discards = computed(() => {
    const reading = this.reading();
    return !!reading && discardsSomething(reading);
  });
  protected readonly lockText = computed(() =>
    texts().failures.worktreeLocked({ reason: this.reading()?.lock ?? '' }),
  );
  protected readonly confirmText = computed(() => {
    const removal = texts().projects.worktreeRemoval;
    if (this.working()) {
      return removal.deleting;
    }
    if (this.reading()?.kind === 'forget') {
      return this.discards() ? texts().projects.removeAndDiscard : texts().common.remove;
    }
    return this.discards() ? removal.deleteAndDiscard : removal.delete;
  });
  protected readonly complete = computed(() => {
    const reading = this.reading();
    return !this.working() && !!reading && reading.kind !== 'locked';
  });
  protected readonly failureText = computed(() => {
    if (this.unsaved()) {
      return texts().projects.worktreeRemoval.notSaved;
    }
    const failure = this.failure();
    return failure === null ? null : failureText(failure);
  });

  ngOnInit(): void {
    void this.load();
  }

  protected close(): void {
    if (!this.working()) {
      this.closed.emit();
    }
  }

  protected async confirm(): Promise<void> {
    const seen = this.reading();
    if (!seen || !this.complete()) {
      return;
    }
    this.working.set(true);
    this.changed.set(false);
    this.unsaved.set(false);
    this.failure.set(null);
    try {
      if (await this.store.holdClosing(this.remove(seen))) {
        this.removed.emit();
        return;
      }
    } catch (error) {
      this.failure.set(error);
      await this.load();
    }
    this.working.set(false);
  }

  private async remove(seen: RemovalReading): Promise<boolean> {
    const fresh = await this.read();
    this.reading.set(fresh);
    if (needsAskingAgain(seen, fresh)) {
      this.changed.set(true);
      this.cancel().nativeElement.focus();
      return false;
    }
    if (fresh.kind === 'locked') {
      return false;
    }
    let forgotten: boolean;
    if (fresh.kind === 'forget') {
      forgotten = await this.forget();
    } else {
      forgotten = await this.closing.whileClosed(fresh.root, async () => {
        await removeWorktree(this.project(), fresh.root, needsForce(fresh));
        return this.forget();
      });
    }
    await this.worktrees.refresh();
    this.unsaved.set(!forgotten);
    return forgotten;
  }

  private async forget(): Promise<boolean> {
    const saved = findProject(this.projectsStore.projects(), this.path());
    if (!saved) {
      return true;
    }
    if (!(await this.projectsStore.removeProject(saved.path))) {
      return false;
    }
    await this.draftsStore.discardProjectDrafts(saved.path);
    return true;
  }

  private async load(): Promise<void> {
    try {
      this.reading.set(await this.read());
    } catch (error) {
      this.reading.set(null);
      this.failure.update((failure) => failure ?? error);
    }
  }

  private async read(): Promise<RemovalReading> {
    const path = this.path();
    const saved = findProject(this.projectsStore.projects(), path);
    const exists = await folderExists(path).catch(() => true);
    const known = this.projectsStore
      .projects()
      .map((project) => project.path)
      .filter((other) => other !== this.project());
    const worktrees = await readWorktrees(this.project(), [...known, path]).catch((error: unknown) => {
      if (exists) {
        throw error;
      }
      return [];
    });
    const listed = findWorktree(worktrees, path);
    const drafts = !!saved && this.draftsStore.hasProjectDrafts(saved.path);
    const base = {
      root: listed?.root ?? path,
      branch: listed?.branch ?? null,
      lock: listed?.locked ?? null,
      changes: [],
      submodules: false,
      drafts,
      terminals: !!saved?.tabs.some(isTerminalTab),
    };
    const there = !!listed && !listed.missing;
    if (!there && !exists) {
      return { ...base, kind: base.lock !== null && !saved ? 'locked' : 'forget' };
    }
    if (base.lock !== null) {
      return { ...base, kind: 'locked' };
    }
    if (!there || listed.original) {
      throw { code: 'notAWorktree' };
    }
    const list = await readChangeList(base.root);
    if (list.status !== 'ok') {
      throw list.status === 'no-git'
        ? { code: 'programMissing', program: 'git' }
        : { code: 'notARepository' };
    }
    const inside = await terminalsInFolder(base.root);
    return {
      ...base,
      kind: 'delete',
      changes: changeKeys(list.changes),
      submodules: await worktreeHasSubmodules(base.root),
      terminals: base.terminals || inside.length > 0,
    };
  }
}
