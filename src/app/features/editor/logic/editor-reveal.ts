import { Injectable, signal } from '@angular/core';
import { Text } from '@codemirror/state';

export interface FilePosition {
  line: number;
  column: number;
}

export interface RevealTarget {
  project: string;
  path: string;
  position: FilePosition | null;
}

export function revealOffset(doc: Text, { line, column }: FilePosition): number {
  if (line > doc.lines) {
    return doc.line(doc.lines).from;
  }
  const { from, to } = doc.line(Math.max(line, 1));
  return Math.min(from + column, to);
}

@Injectable({ providedIn: 'root' })
export class EditorReveal {
  private readonly targetState = signal<RevealTarget | null>(null);

  readonly target = this.targetState.asReadonly();

  request(target: RevealTarget): void {
    this.targetState.set(target);
  }

  finish(): void {
    this.targetState.set(null);
  }
}
