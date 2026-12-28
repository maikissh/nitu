import { Injectable, inject, signal } from '@angular/core';

import { DataStore } from '../../../../data/data-store';
import { trashEntry } from '../../../../data/files/actions/file-actions';
import { readTextFile } from '../../../../data/files/contents/text-files';
import { DocumentSaving, OpenFile } from '../documents/document-saving';

interface Question extends OpenFile {
  answer: (tabsSaved: boolean) => void;
}

@Injectable({ providedIn: 'root' })
export class TabClosing {
  private readonly store = inject(DataStore);
  private readonly saving = inject(DocumentSaving);
  private readonly questionState = signal<Question | null>(null);

  private readonly removedState = signal(0);

  readonly question = this.questionState.asReadonly();
  readonly removedFiles = this.removedState.asReadonly();

  request(project: string, path: string): Promise<boolean> {
    if (!this.store.hasDraft(project, path)) {
      return this.close(project, path);
    }
    this.cancel();
    return new Promise((answer) => this.questionState.set({ project, path, answer }));
  }

  async save(): Promise<void> {
    const question = this.take();
    if (!question) {
      return;
    }
    const { project, path, answer } = question;
    const saved = await this.saving.save(project, path);
    const closable = saved && !this.store.hasDraft(project, path);
    answer(closable ? await this.close(project, path) : true);
  }

  async discard(): Promise<void> {
    const question = this.take();
    if (!question) {
      return;
    }
    const { project, path, answer } = question;
    const closed = await this.store.closeTab(project, path);
    if (closed) {
      await this.store.discardDraft(project, path);
      await this.removeIfEmpty(path);
    }
    answer(closed);
  }

  cancel(): void {
    this.take()?.answer(true);
  }

  private async close(project: string, path: string): Promise<boolean> {
    const closed = await this.store.closeTab(project, path);
    if (closed) {
      await this.removeIfEmpty(path);
    }
    return closed;
  }

  private async removeIfEmpty(path: string): Promise<void> {
    if (!this.store.isNewFile(path)) {
      return;
    }
    await this.store.forgetNewFile(path);
    try {
      const file = await readTextFile(path);
      if (file.kind === 'text' && !file.text.trim()) {
        await trashEntry(path);
        this.removedState.update((count) => count + 1);
      }
    } catch {
      return;
    }
  }

  private take(): Question | null {
    const question = this.questionState();
    this.questionState.set(null);
    return question;
  }
}
