import { signal } from '@angular/core';

import { AppData, LoadProblem } from '../models';
import { writeDataFile } from '../storage/data-file';
import { createInitialData } from '../storage/initial-data';

export abstract class StoreBase {
  protected readonly dataState = signal(createInitialData());
  protected readonly loadProblemState = signal<LoadProblem | null>(null);
  protected queue: Promise<unknown> = Promise.resolve();
  protected canSave = false;

  protected commit(change: (data: AppData) => AppData | null): Promise<boolean> {
    return this.enqueue(async () => {
      const data = change(this.dataState());
      if (!data || !this.canSave) {
        return false;
      }
      try {
        await writeDataFile(data);
      } catch {
        return false;
      }
      this.dataState.set(data);
      return true;
    });
  }

  protected enqueue<T>(task: () => Promise<T>): Promise<T> {
    const result = this.queue.then(task);
    this.queue = result.catch(() => undefined);
    return result;
  }
}
