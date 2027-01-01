import { ChangeDetectionStrategy, Component, booleanAttribute, computed, inject, input, signal } from '@angular/core';

import { ProjectsStore } from '../../../../data/store/projects-store';
import { SettingsStore } from '../../../../data/store/settings-store';
import { createRepository, isGitRepository, pickFolder } from '../../../../data/projects/folders/project-folders';
import { Button } from '../../../../shared/button/button';
import { Dialog } from '../../../../shared/dialog/dialog';
import { Icon } from '../../../../shared/icon/icon';
import { ProjectWorktrees } from '../../logic/worktrees/project-worktrees';
import { needsRepositoryQuestion } from './open-folder-button-question';
import { texts } from '../../../../texts/texts';
import { failureText } from '../../../../texts/failures';

type Failure = { kind: 'folder'; detail: unknown } | { kind: 'project' } | { kind: 'setting' };

@Component({
  selector: 'nt-open-folder-button',
  imports: [Button, Dialog, Icon],
  templateUrl: './open-folder-button.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'l-flex l-flex--column l-flex--align-items-center l-flex--gap-2' },
})
export class OpenFolderButton {
  protected readonly texts = texts;
  private readonly settingsStore = inject(SettingsStore);
  private readonly projectsStore = inject(ProjectsStore);
  private readonly worktrees = inject(ProjectWorktrees);
  private opening = false;

  readonly compact = input(false, { transform: booleanAttribute });

  readonly large = input(false, { transform: booleanAttribute });
  readonly even = input(false, { transform: booleanAttribute });

  protected readonly folderToConfirm = signal<string | null>(null);
  protected readonly stopAsking = signal(false);
  protected readonly creating = signal(false);
  private readonly creationFailure = signal<{ detail: unknown } | null>(null);
  protected readonly creationError = computed(() => {
    const failure = this.creationFailure();
    return failure && failureText(failure.detail);
  });
  private readonly failure = signal<Failure | null>(null);
  protected readonly errorMessage = computed(() => {
    const failure = this.failure();
    if (!failure) {
      return null;
    }
    const { folderNotOpened, projectNotSaved, changeNotSaved } = texts().projects;
    if (failure.kind === 'folder') {
      return folderNotOpened(failureText(failure.detail));
    }
    return failure.kind === 'project' ? projectNotSaved : changeNotSaved;
  });

  protected async open(): Promise<void> {
    if (this.opening) {
      return;
    }
    this.opening = true;
    this.failure.set(null);
    try {
      const path = await pickFolder(this.settingsStore.theme());
      if (path === null) {
        return;
      }
      const unasked = this.projectsStore.openWithoutGitUnasked();
      if (await needsRepositoryQuestion(this.projectsStore.projects(), path, unasked, isGitRepository)) {
        this.stopAsking.set(false);
        this.creationFailure.set(null);
        this.folderToConfirm.set(path);
      } else {
        await this.add(path);
      }
    } catch (error) {
      this.failure.set({ kind: 'folder', detail: error });
    } finally {
      this.opening = false;
    }
  }

  protected async openWithoutRepository(path: string): Promise<void> {
    if (this.folderToConfirm() !== null && !this.creating()) {
      await this.addAnswered(path);
    }
  }

  protected async createAndOpen(path: string): Promise<void> {
    if (this.folderToConfirm() === null || this.creating()) {
      return;
    }
    this.creating.set(true);
    this.creationFailure.set(null);
    try {
      await createRepository(path);
    } catch (error) {
      this.creationFailure.set({ detail: error });
      return;
    } finally {
      this.creating.set(false);
    }
    await this.addAnswered(path);
  }

  protected close(): void {
    if (!this.creating()) {
      this.folderToConfirm.set(null);
    }
  }

  private async addAnswered(path: string): Promise<void> {
    const stopAsking = this.stopAsking();
    this.close();
    if ((await this.add(path)) && stopAsking && !(await this.projectsStore.setOpenWithoutGitUnasked(true))) {
      this.failure.set({ kind: 'setting' });
    }
  }

  private async add(path: string): Promise<boolean> {
    const card = await this.worktrees.findCard(path);
    const added = card
      ? await this.projectsStore.openWorktree(card.project, card.path)
      : await this.projectsStore.addProject(path);
    if (!added) {
      this.failure.set({ kind: 'project' });
    }
    return added;
  }
}
