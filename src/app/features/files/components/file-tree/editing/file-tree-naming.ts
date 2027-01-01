import { signal } from '@angular/core';

import { createEntry } from '../../../../../data/files/actions/new-entry';
import { FileMoving } from '../../../logic/file-moving';
import { TreeDraft } from '../rows/file-tree-rows';
import { Entry } from '../drag/file-tree-drag';
import { TreeHost } from './file-tree-host';

export class TreeNaming {
  readonly draft = signal<TreeDraft | null>(null);
  readonly renaming = signal<Entry | null>(null);
  private working = false;

  constructor(
    private readonly moving: FileMoving,
    private readonly host: TreeHost,
  ) {}

  async acceptName(event: Event, field: HTMLInputElement): Promise<void> {
    event.preventDefault();
    const draft = this.draft();
    const renamed = this.renaming();
    if (this.working || !field.value.trim()) {
      return;
    }
    if (renamed?.name === field.value) {
      this.cancelName(event);
      return;
    }
    this.working = true;
    this.host.fail(null);
    try {
      if (draft) {
        await this.create(draft, field.value);
      } else if (renamed) {
        await this.rename(renamed, field.value);
      }
    } catch (error) {
      this.host.fail({ kind: 'error', error });
    } finally {
      this.working = false;
    }
  }

  cancelName(event: Event): void {
    event.preventDefault();
    this.endNaming();
    this.host.focus();
  }

  async leaveName(field: HTMLInputElement): Promise<void> {
    if (document.activeElement === field || this.working) {
      return;
    }
    const draft = this.draft();
    if (!draft || !field.value.trim()) {
      this.endNaming();
      return;
    }
    this.working = true;
    this.host.fail(null);
    try {
      const path = await createEntry(draft.folder, field.value, draft.isFolder);
      this.draft.set(null);
      await this.host.unfold(path);
    } catch (error) {
      this.draft.set(null);
      this.host.fail({ kind: 'error', error });
    } finally {
      this.working = false;
    }
  }

  private endNaming(): void {
    this.draft.set(null);
    this.renaming.set(null);
    this.host.fail(null);
  }

  async create({ folder, isFolder }: TreeDraft, name: string): Promise<void> {
    const path = await createEntry(folder, name, isFolder);
    this.draft.set(null);
    await this.host.show(path);
    if (isFolder) {
      this.host.focus();
    } else {
      await this.host.open(path);
    }
  }

  async rename(entry: Entry, name: string): Promise<void> {
    const project = this.host.root();
    if (project === null) {
      return;
    }
    const path = await this.moving.rename(project, entry.path, name);
    this.renaming.set(null);
    this.host.follow();
    await this.host.show(path);
    this.host.focus();
  }
}
