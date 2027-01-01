import { Injectable, inject, signal } from '@angular/core';

import { DraftsStore } from '../../../../data/store/drafts-store';
import { ProjectsStore } from '../../../../data/store/projects-store';
import { TabsStore } from '../../../../data/store/tabs-store';
import { trashEntry } from '../../../../data/files/actions/file-actions';
import { readTextFile } from '../../../../data/files/contents/text-files';
import { findTerminal } from '../../../../data/projects/workspace/tabs';
import { DocumentSaving, OpenFile } from '../documents/disk/document-saving';

interface Question extends OpenFile {
  answer: (tabsSaved: boolean) => void;
}

interface PinnedQuestion {
  project: string;
  id: string;
  name: string;
  answer: (tabsSaved: boolean) => void;
}

@Injectable({ providedIn: 'root' })
export class TabClosing {
  private readonly projectsStore = inject(ProjectsStore);
  private readonly tabsStore = inject(TabsStore);
  private readonly draftsStore = inject(DraftsStore);
  private readonly saving = inject(DocumentSaving);
  private readonly questionState = signal<Question | null>(null);

  private readonly pinnedState = signal<PinnedQuestion | null>(null);
  private readonly removedState = signal(0);

  readonly question = this.questionState.asReadonly();
  readonly pinnedQuestion = this.pinnedState.asReadonly();
  readonly removedFiles = this.removedState.asReadonly();

  request(project: string, path: string, name = ''): Promise<boolean> {
    const pinned = findTerminal(this.projectsStore.projects(), project, path)?.pinned;
    if (pinned && !this.tabsStore.closePinnedUnasked()) {
      this.cancel();
      return new Promise((answer) => this.pinnedState.set({ project, id: path, name, answer }));
    }
    if (!this.draftsStore.hasDraft(project, path)) {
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
    const closable = saved && !this.draftsStore.hasDraft(project, path);
    answer(closable ? await this.close(project, path) : true);
  }

  async discard(): Promise<void> {
    const question = this.take();
    if (!question) {
      return;
    }
    const { project, path, answer } = question;
    const closed = await this.tabsStore.closeTab(project, path);
    if (closed) {
      await this.draftsStore.discardDraft(project, path);
      await this.removeIfEmpty(path);
    }
    answer(closed);
  }

  async closePinned(stopAsking: boolean): Promise<void> {
    const question = this.takePinned();
    if (!question) {
      return;
    }
    const { project, id, answer } = question;
    const remembered = !stopAsking || (await this.tabsStore.setClosePinnedUnasked(true));
    answer((await this.close(project, id)) && remembered);
  }

  cancel(): void {
    this.take()?.answer(true);
    this.takePinned()?.answer(true);
  }

  private async close(project: string, path: string): Promise<boolean> {
    const closed = await this.tabsStore.closeTab(project, path);
    if (closed) {
      await this.removeIfEmpty(path);
    }
    return closed;
  }

  private async removeIfEmpty(path: string): Promise<void> {
    if (!this.tabsStore.isNewFile(path)) {
      return;
    }
    await this.tabsStore.forgetNewFile(path);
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

  private takePinned(): PinnedQuestion | null {
    const question = this.pinnedState();
    this.pinnedState.set(null);
    return question;
  }

  private take(): Question | null {
    const question = this.questionState();
    this.questionState.set(null);
    return question;
  }
}
