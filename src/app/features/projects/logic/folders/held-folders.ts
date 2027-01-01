import { Injectable, computed, signal } from '@angular/core';

import { isPathInside, isSamePath } from '../../../../data/values/paths/file-paths';

@Injectable({ providedIn: 'root' })
export class HeldFolders {
  private readonly folders = signal<readonly string[]>([]);
  private readonly changeCount = signal(0);

  readonly changes = computed(() => this.changeCount());

  hold(folder: string): () => void {
    this.folders.update((folders) => [...folders, folder]);
    this.changeCount.update((count) => count + 1);
    return () => {
      this.folders.update((folders) => folders.filter((other) => other !== folder));
      this.changeCount.update((count) => count + 1);
    };
  }

  isHeld(path: string): boolean {
    return this.folders().some((folder) => isSamePath(path, folder) || isPathInside(path, folder));
  }

  affects(path: string): boolean {
    return this.isHeld(path) || this.folders().some((folder) => isPathInside(folder, path));
  }
}
