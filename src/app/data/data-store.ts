import { inject, Injectable } from '@angular/core';

import { NEW_USER_LOCALE } from './settings/appearance/locale';
import { runBeforeClosing, withinLimit } from './storage/app-closing';
import { readDataFile, setAsideDataFile } from './storage/data-file';
import { isEveryTabRead, parseStoredData } from './storage/stored-data';
import { DraftsStore, StoredState } from './store/drafts-store';
import { ProjectsStore } from './store/projects-store';
import { StoreState } from './store/store-state';

export { DRAFT_DELAY_MS } from './store/drafts-store';

@Injectable({ providedIn: 'root' })
export class DataStore {
  private readonly state = inject(StoreState);
  private readonly projectsStore = inject(ProjectsStore);
  private readonly draftsStore = inject(DraftsStore);
  private readonly fileWrites = new Set<Promise<unknown>>();
  private readonly closingTasks: (() => Promise<unknown>)[] = [];
  readonly loadProblem = this.state.loadProblem.asReadonly();

  load(): Promise<void> {
    void runBeforeClosing(() => this.finishWriting()).catch(() => undefined);
    return this.state.enqueue(async () => {
      this.state.data.update((data) => ({ ...data, locale: NEW_USER_LOCALE }));
      await this.draftsStore.readDrafts();
      try {
        const stored = await this.readStored();
        await this.draftsStore.removeOrphanDrafts(this.projectsStore.projects(), stored);
        this.state.canSave = true;
      } catch (error) {
        this.state.canSave = false;
        this.state.loadProblem.set({ kind: 'unreadable', reason: error });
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
      this.state.data.set(data);
      return isEveryTabRead(stored, data) ? 'complete' : 'doubtful';
    }
    const backupPath = await setAsideDataFile();
    this.state.loadProblem.set({ kind: 'damaged', backupPath });
    return 'setAside';
  }

  private async finishWriting(): Promise<void> {
    await Promise.allSettled(this.closingTasks.map((task) => task()));
    await Promise.allSettled(this.fileWrites);
    await this.draftsStore.flushDrafts();
  }
}
