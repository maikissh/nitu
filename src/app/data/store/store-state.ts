import { Injectable, signal } from '@angular/core';

import { AppData, LoadProblem } from '../models';
import { writeDataFile } from '../storage/data-file';
import { createInitialData } from '../storage/initial-data';

@Injectable({ providedIn: 'root' })
export class StoreState {
  readonly data = signal(createInitialData());
  readonly loadProblem = signal<LoadProblem | null>(null);
  canSave = false;
  private queue: Promise<unknown> = Promise.resolve();

  commit(change: (data: AppData) => AppData | null): Promise<boolean> {
    return this.enqueue(async () => {
      const data = change(this.data());
      if (!data || !this.canSave) {
        return false;
      }
      try {
        await writeDataFile(data);
      } catch {
        return false;
      }
      this.data.set(data);
      return true;
    });
  }

  enqueue<T>(task: () => Promise<T>): Promise<T> {
    const result = this.queue.then(task);
    this.queue = result.catch(() => undefined);
    return result;
  }
}
