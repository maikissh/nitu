import { Injectable, inject, signal } from '@angular/core';

import { DataStore } from '../../../data/data-store';
import { isFileFormatted } from '../../../data/files/formatted-files';
import { viewKindOf } from './view-kind';

@Injectable({ providedIn: 'root' })
export class EditorViews {
  private readonly store = inject(DataStore);
  private readonly rendered = signal<ReadonlySet<string>>(new Set());
  private readonly inCode = signal<ReadonlySet<string>>(new Set());

  isRendered(project: string, path: string): boolean {
    const key = viewKey(project, path);
    if (viewKindOf(path) === 'markdown') {
      return isFileFormatted(this.store.formattedFiles(), path) && !this.inCode().has(key);
    }
    return this.rendered().has(key);
  }

  show(project: string, path: string, rendered: boolean): void {
    const key = viewKey(project, path);
    this.rendered.update((keys) => withKey(keys, key, rendered));
    this.inCode.update((keys) => withKey(keys, key, false));
    if (viewKindOf(path) === 'markdown') {
      void this.store.setFileFormatted(path, rendered);
    }
  }

  showCodeOnce(project: string, path: string): void {
    const key = viewKey(project, path);
    this.rendered.update((keys) => withKey(keys, key, false));
    this.inCode.update((keys) => withKey(keys, key, true));
  }
}

function withKey(keys: ReadonlySet<string>, key: string, present: boolean): ReadonlySet<string> {
  const next = new Set(keys);
  if (present) {
    next.add(key);
  } else {
    next.delete(key);
  }
  return next;
}

function viewKey(project: string, path: string): string {
  return JSON.stringify([project, path]);
}
