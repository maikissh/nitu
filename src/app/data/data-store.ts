import { Injectable } from '@angular/core';

import { removeDraft } from './files/contents/drafts';
import { hasTab } from './projects/workspace/tabs';
import { NEW_USER_LOCALE } from './settings/appearance/locale';
import { runBeforeClosing, withinLimit } from './storage/app-closing';
import {
  copyDataFileAside,
  hasSetAsideData,
  readDataFile,
  setAsideDataFile,
} from './storage/data-file';
import { deleteDraftFile } from './storage/draft-files';
import { isEveryTabRead, parseStoredData } from './storage/stored-data';
import { DraftsStore } from './store/drafts-store';

export { DRAFT_DELAY_MS } from './store/drafts-store';

type StoredState = 'complete' | 'doubtful' | 'setAside';

@Injectable({ providedIn: 'root' })
export class DataStore extends DraftsStore {
  private readonly fileWrites = new Set<Promise<unknown>>();
  private readonly closingTasks: (() => Promise<unknown>)[] = [];
  readonly loadProblem = this.loadProblemState.asReadonly();

  load(): Promise<void> {
    void runBeforeClosing(() => this.finishWriting()).catch(() => undefined);
    return this.enqueue(async () => {
      this.dataState.update((data) => ({ ...data, locale: NEW_USER_LOCALE }));
      await this.readDrafts();
      try {
        await this.removeOrphanDrafts(await this.readStored());
        this.canSave = true;
      } catch (error) {
        this.canSave = false;
        this.loadProblemState.set({ kind: 'unreadable', reason: error });
      }
    });
  }

  holdClosing<T>(write: Promise<T>): Promise<T> {
    this.fileWrites.add(write);
    const forget = () => this.fileWrites.delete(write);
    void write.then(forget, forget);
    return write;
  }

  beforeClosing(task: () => Promise<unknown>): void {
    this.closingTasks.push(task);
  }

  saveBeforeClosing(): Promise<void> {
    return withinLimit(this.finishWriting());
  }

  private async readStored(): Promise<StoredState> {
    const file = await readDataFile();
    if (file.kind === 'missing') {
      return 'doubtful';
    }
    const stored = file.kind === 'found' ? file.data : null;
    const data = parseStoredData(stored);
    if (data) {
      this.dataState.set(data);
      return isEveryTabRead(stored, data) ? 'complete' : 'doubtful';
    }
    const backupPath = await setAsideDataFile();
    this.loadProblemState.set({ kind: 'damaged', backupPath });
    return 'setAside';
  }

  private async removeOrphanDrafts(stored: StoredState): Promise<void> {
    const orphans = this.draftsState().filter(
      ({ project, path }) => !hasTab(this.projects(), project, path),
    );
    if (orphans.length === 0 || stored === 'setAside') {
      return;
    }
    if (stored === 'doubtful') {
      await copyDataFileAside();
      return;
    }
    if (await hasSetAsideData().catch(() => true)) {
      return;
    }
    for (const { project, path } of orphans) {
      try {
        await deleteDraftFile(project, path);
      } catch {
        continue;
      }
      this.draftsState.update((drafts) => removeDraft(drafts, project, path));
    }
  }

  private async finishWriting(): Promise<void> {
    await Promise.allSettled(this.closingTasks.map((task) => task()));
    await Promise.allSettled(this.fileWrites);
    await this.flushDrafts();
  }
}
