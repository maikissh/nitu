import { Injectable, inject, signal } from '@angular/core';

import { DataStore } from '../../../data/data-store';
import { DocumentSaving, OpenFile } from './document-saving';

interface Question extends OpenFile {
  answer: (tabsSaved: boolean) => void;
}

@Injectable({ providedIn: 'root' })
export class TabClosing {
  private readonly store = inject(DataStore);
  private readonly saving = inject(DocumentSaving);
  private readonly questionState = signal<Question | null>(null);

  readonly question = this.questionState.asReadonly();

  request(project: string, path: string): Promise<boolean> {
    if (!this.store.hasDraft(project, path)) {
      return this.store.closeTab(project, path);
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
    answer(closable ? await this.store.closeTab(project, path) : true);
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
    }
    answer(closed);
  }

  cancel(): void {
    this.take()?.answer(true);
  }

  private take(): Question | null {
    const question = this.questionState();
    this.questionState.set(null);
    return question;
  }
}
