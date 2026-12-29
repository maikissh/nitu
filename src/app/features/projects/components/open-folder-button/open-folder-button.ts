import { ChangeDetectionStrategy, Component, booleanAttribute, computed, inject, input, signal } from '@angular/core';

import { DataStore } from '../../../../data/data-store';
import { isGitRepository, pickFolder } from '../../../../data/projects/folders/project-folders';
import { Button } from '../../../../shared/button/button';
import { Dialog } from '../../../../shared/dialog/dialog';
import { Icon } from '../../../../shared/icon/icon';
import { needsRepositoryQuestion } from './open-folder-button-question';
import { texts } from '../../../../texts/texts';
import { failureText } from '../../../../texts/failures';

type Failure = { kind: 'folder'; detail: unknown } | { kind: 'project' };

@Component({
  selector: 'nt-open-folder-button',
  imports: [Button, Dialog, Icon],
  templateUrl: './open-folder-button.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'l-flex l-flex--column l-flex--align-items-center l-flex--gap-2' },
})
export class OpenFolderButton {
  protected readonly texts = texts;
  private readonly store = inject(DataStore);
  private opening = false;

  readonly compact = input(false, { transform: booleanAttribute });

  readonly large = input(false, { transform: booleanAttribute });
  readonly even = input(false, { transform: booleanAttribute });

  protected readonly folderToConfirm = signal<string | null>(null);
  private readonly failure = signal<Failure | null>(null);
  protected readonly errorMessage = computed(() => {
    const failure = this.failure();
    if (!failure) {
      return null;
    }
    const { folderNotOpened, projectNotSaved } = texts().projects;
    return failure.kind === 'folder' ? folderNotOpened(failureText(failure.detail)) : projectNotSaved;
  });

  protected async open(): Promise<void> {
    if (this.opening) {
      return;
    }
    this.opening = true;
    this.failure.set(null);
    try {
      const path = await pickFolder(this.store.theme());
      if (path === null) {
        return;
      }
      if (await needsRepositoryQuestion(this.store.projects(), path, isGitRepository)) {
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

  protected confirm(path: string): Promise<void> {
    this.close();
    return this.add(path);
  }

  protected close(): void {
    this.folderToConfirm.set(null);
  }

  private async add(path: string): Promise<void> {
    if (!(await this.store.addProject(path))) {
      this.failure.set({ kind: 'project' });
    }
  }
}
