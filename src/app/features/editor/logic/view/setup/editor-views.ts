import { Injectable, inject, signal } from '@angular/core';

import { TabsStore } from '../../../../../data/store/tabs-store';
import { isFileInCode } from '../../../../../data/files/contents/code-files';
import { movedPath } from '../../../../../data/projects/folders/moved-paths';
import { isSamePath } from '../../../../../data/values/paths/file-paths';
import { viewKindOf } from './view-kind';

@Injectable({ providedIn: 'root' })
export class EditorViews {
  private readonly tabsStore = inject(TabsStore);
  private readonly rendered = signal<ReadonlySet<string>>(new Set());
  private readonly inCode = signal<ReadonlySet<string>>(new Set());

  isRendered(project: string, path: string): boolean {
    const key = viewKey(project, path);
    const kind = viewKindOf(path);
    if (kind === 'markdown') {
      return !isFileInCode(this.tabsStore.codeFiles(), path) && !this.inCode().has(key);
    }
    return kind === 'svg' ? !this.inCode().has(key) : this.rendered().has(key);
  }

  show(project: string, path: string, rendered: boolean): void {
    const key = viewKey(project, path);
    this.rendered.update((keys) => withKey(keys, key, rendered));
    const kind = viewKindOf(path);
    this.inCode.update((keys) => withKey(keys, key, !rendered && kind === 'svg'));
    if (kind === 'markdown') {
      void this.tabsStore.setFileInCode(path, !rendered);
    }
  }

  relocate(project: string, from: string, to: string): void {
    this.rendered.update((keys) => movedKeys(keys, project, from, to));
    this.inCode.update((keys) => movedKeys(keys, project, from, to));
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

function movedKeys(
  keys: ReadonlySet<string>,
  project: string,
  from: string,
  to: string,
): ReadonlySet<string> {
  return new Set(
    [...keys].map((key) => {
      const [owner, path] = JSON.parse(key) as [string, string];
      const next = isSamePath(owner, project) ? movedPath(path, from, to) : null;
      return next === null ? key : viewKey(owner, next);
    }),
  );
}

function viewKey(project: string, path: string): string {
  return JSON.stringify([project, path]);
}
