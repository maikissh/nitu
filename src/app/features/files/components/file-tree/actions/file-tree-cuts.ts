import { computed, signal } from '@angular/core';

import { movedPath } from '../../../../../data/projects/folders/moved-paths';
import { Entry } from '../drag/file-tree-drag';

export class TreeCuts {
  private readonly cuts = signal<ReadonlyMap<string, Entry>>(new Map());

  readonly current = computed(() => {
    const root = this.root();
    return root === null ? null : (this.cuts().get(root) ?? null);
  });

  constructor(private readonly root: () => string | null) {}

  set(entry: Entry | null): void {
    const root = this.root();
    if (root === null) {
      return;
    }
    this.cuts.update((cuts) => {
      const next = new Map(cuts);
      if (entry) {
        next.set(root, entry);
      } else {
        next.delete(root);
      }
      return next;
    });
  }

  relocate(project: string, from: string, to: string): void {
    this.cuts.update((cuts) => {
      const cut = cuts.get(project);
      const path = cut && movedPath(cut.path, from, to);
      return cut && path ? new Map(cuts).set(project, { ...cut, path }) : cuts;
    });
  }
}
