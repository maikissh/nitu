import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class EditorViews {
  private readonly rendered = signal<ReadonlySet<string>>(new Set());

  isRendered(project: string, path: string): boolean {
    return this.rendered().has(viewKey(project, path));
  }

  show(project: string, path: string, rendered: boolean): void {
    this.rendered.update((keys) => {
      const next = new Set(keys);
      if (rendered) {
        next.add(viewKey(project, path));
      } else {
        next.delete(viewKey(project, path));
      }
      return next;
    });
  }
}

function viewKey(project: string, path: string): string {
  return JSON.stringify([project, path]);
}
