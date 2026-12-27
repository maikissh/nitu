import { Injectable, signal } from '@angular/core';
import { EditorState, StateEffect } from '@codemirror/state';

import { FileDiff } from '../../../data/models';

export type DiffResult = FileDiff | { status: 'failed'; message: string; deleted: boolean };

export interface KeptDiff {
  target: string;
  result: DiffResult;
  state: EditorState | null;
  scroll: StateEffect<unknown> | null;
}

export interface DiffFocus {
  project: string;
  path: string;
}

@Injectable({ providedIn: 'root' })
export class DiffViews {
  private readonly kept = new Map<string, KeptDiff>();
  private readonly focusState = signal<DiffFocus | null>(null);

  readonly focusRequest = this.focusState.asReadonly();

  keep(project: string, diff: KeptDiff): void {
    this.kept.set(project, diff);
  }

  recall(project: string, target: string): KeptDiff | null {
    const diff = this.kept.get(project);
    return diff?.target === target ? diff : null;
  }

  requestFocus(project: string, path: string): void {
    this.focusState.set({ project, path });
  }

  finishFocus(): void {
    this.focusState.set(null);
  }
}
