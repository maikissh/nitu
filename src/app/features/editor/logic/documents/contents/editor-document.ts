import { WritableSignal } from '@angular/core';
import { EditorState, Extension, StateEffect, Text } from '@codemirror/state';
import { EditorView } from '@codemirror/view';

import { TextFormat } from '../../../../../data/files/contents/text-contents';
import { FileContents, UnreadableReason } from '../../../../../data/models';

export type DocumentStatus = 'loading' | 'ready' | 'failed' | UnreadableReason;

export type DiskOutcome =
  | { kind: 'done' }
  | { kind: 'conflict' }
  | { kind: 'failed'; reason: unknown }
  | { kind: 'unreadable'; reason: UnreadableReason | 'failed' };

export interface DiskFile {
  file: FileContents | null;
  language: Extension;
  stamp: string | null;
}

export interface Move {
  project: string;
  from: string;
  to: string;
}

export interface OpenText {
  project: string;
  path: string;
  text: Text;
  change: number;
}

export interface ClosedDocument {
  project: string;
  path: string;
  text: Text | null;
  clean: boolean;
  change: number;
}

export interface EditorDocument {
  readonly project: string;
  readonly path: string;
  readonly status: WritableSignal<DocumentStatus>;
  readonly revision: WritableSignal<number>;
  readonly changedOnDisk: WritableSignal<boolean>;
  stamp: string | null;
  change: number;
  missed: boolean;
  newerOnDisk: string | null;
  dismissed: string | null;
  state: EditorState | null;
  scroll: StateEffect<unknown> | null;
  formattedScroll: number;
  format: TextFormat;
  fingerprint: string;
  saved: Text | null;
  loading: Promise<void>;
  view: EditorView | null;
  settle?: (() => void) | null;
}

export function documentKey(project: string, path: string): string {
  return JSON.stringify([project, path]);
}

export function toText(content: string): Text {
  return Text.of(content.split('\n'));
}
