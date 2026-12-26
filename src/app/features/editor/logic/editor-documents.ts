import { Injectable, WritableSignal, effect, inject, signal } from '@angular/core';
import { EditorSelection, EditorState, Extension, StateEffect, Text } from '@codemirror/state';
import { EditorView } from '@codemirror/view';

import { DataStore } from '../../../data/data-store';
import { TextFormat, formatTextContents, parseTextContents } from '../../../data/files/text-contents';
import { overwriteTextFile, readTextFile, saveTextFile } from '../../../data/files/text-files';
import { FileContents, SaveResult, UnreadableReason } from '../../../data/models';
import { folderExists } from '../../../data/projects/project-folders';
import { hasTab } from '../../../data/projects/tabs';
import { fileName, isSamePath } from '../../../data/values/paths/file-paths';
import { EDITOR_EXTENSIONS } from './editor-extensions';
import { loadLanguage } from './editor-languages';
import { findTextChange } from './text-change';
import { formatUnreadableReason } from './unreadable-reasons';

export type DocumentStatus = 'loading' | 'ready' | 'failed' | UnreadableReason;

export type DiskOutcome =
  | { kind: 'done' }
  | { kind: 'conflict' }
  | { kind: 'failed'; reason: string };

interface DiskFile {
  file: FileContents | null;
  language: Extension;
}

type Send = (text: string, fingerprint: string) => Promise<SaveResult>;

const DONE: DiskOutcome = { kind: 'done' };

export interface EditorDocument {
  readonly project: string;
  readonly path: string;
  readonly status: WritableSignal<DocumentStatus>;
  readonly revision: WritableSignal<number>;
  state: EditorState | null;
  scroll: StateEffect<unknown> | null;
  format: TextFormat;
  fingerprint: string;
  saved: Text | null;
  loading: Promise<void>;
  view: EditorView | null;
}

@Injectable({ providedIn: 'root' })
export class EditorDocuments {
  private readonly store = inject(DataStore);
  private readonly documents = new Map<string, EditorDocument>();
  private readonly writeCount = signal(0);

  readonly writes = this.writeCount.asReadonly();
  private queue: Promise<unknown> = Promise.resolve();

  constructor() {
    effect(() => {
      const projects = this.store.projects();
      for (const [key, { project, path }] of this.documents) {
        if (!hasTab(projects, project, path)) {
          this.documents.delete(key);
        }
      }
    });
  }

  open(project: string, path: string): EditorDocument {
    const key = documentKey(project, path);
    const existing = this.documents.get(key);
    if (existing) {
      const status = existing.status();
      if (status !== 'ready' && status !== 'loading') {
        existing.status.set('loading');
        existing.loading = this.load(existing);
      }
      return existing;
    }
    const document: EditorDocument = {
      project,
      path,
      status: signal<DocumentStatus>('loading'),
      revision: signal(0),
      state: null,
      scroll: null,
      format: { bom: false, lineBreak: '\n' },
      fingerprint: '',
      saved: null,
      loading: Promise.resolve(),
      view: null,
    };
    this.documents.set(key, document);
    document.loading = this.load(document);
    return document;
  }

  edit(document: EditorDocument, content: string): void {
    const { state, view } = document;
    const current = state?.doc.toString();
    if (!state || current === undefined || current === content) {
      return;
    }
    const transaction = state.update({ changes: findTextChange(current, content) });
    if (view) {
      view.dispatch(transaction);
      return;
    }
    document.state = transaction.state;
    this.keepUnsaved(document, transaction.state.doc);
  }

  save(project: string, path: string): Promise<DiskOutcome> {
    return this.store.holdClosing(
      this.enqueue(() =>
        this.write(project, path, (text, fingerprint) => saveTextFile(path, text, fingerprint)),
      ),
    );
  }

  overwrite(project: string, path: string): Promise<DiskOutcome> {
    return this.store.holdClosing(
      this.enqueue(() => this.write(project, path, (text) => overwriteTextFile(path, text))),
    );
  }

  loadFromDisk(project: string, path: string): Promise<DiskOutcome> {
    return this.enqueue(async (): Promise<DiskOutcome> => {
      const document = this.open(project, path);
      await document.loading;
      const { file, language } = await readDisk(path);
      if (file?.kind !== 'text') {
        return { kind: 'failed', reason: formatUnreadableReason(file?.reason ?? 'failed') };
      }
      this.replace(document, file, language);
      await this.store.discardDraft(project, path);
      return DONE;
    });
  }

  refresh(): Promise<void> {
    return this.enqueue(async () => {
      for (const document of [...this.documents.values()]) {
        if (await isFolderThere(document.project)) {
          await this.reread(document);
        }
      }
    });
  }

  private async reread(document: EditorDocument): Promise<void> {
    const { project, path } = document;
    if (this.store.hasDraft(project, path)) {
      return;
    }
    await document.loading;
    const disk = await readDisk(path);
    if (this.store.hasDraft(project, path) || !hasTab(this.store.projects(), project, path)) {
      return;
    }
    if (isMissing(disk.file)) {
      await this.store.closeTab(project, path);
    } else {
      this.apply(document, disk);
    }
  }

  private async write(project: string, path: string, send: Send): Promise<DiskOutcome> {
    const document = this.open(project, path);
    await document.loading;
    if (!this.store.hasDraft(project, path)) {
      const disk = await readDisk(path);
      if (!isMissing(disk.file) || !document.state) {
        this.apply(document, disk);
        return DONE;
      }
    }
    if (!document.state) {
      return { kind: 'failed', reason: formatUnreadableReason('failed') };
    }
    const doc = document.state.doc;
    const text = formatTextContents(doc.toString(), document.format);
    const previous = document.saved;
    document.saved = null;
    this.keepUnsaved(document, doc);
    await this.store.flushDrafts();
    let result: SaveResult;
    try {
      result = await send(text, document.fingerprint);
    } catch (error) {
      document.saved = previous;
      return { kind: 'failed', reason: String(error) };
    }
    if (result.kind === 'conflict') {
      document.saved = previous;
      return { kind: 'conflict' };
    }
    document.fingerprint = result.fingerprint;
    document.saved = doc;
    this.writeCount.update((count) => count + 1);
    if (hasTab(this.store.projects(), project, path)) {
      this.keepUnsaved(document, document.state.doc);
    }
    await this.updateCopies(document, { kind: 'text', text, fingerprint: result.fingerprint });
    return DONE;
  }

  private async updateCopies(source: EditorDocument, file: FileContents): Promise<void> {
    for (const copy of this.documents.values()) {
      if (copy === source || !isSamePath(copy.path, source.path)) {
        continue;
      }
      await copy.loading;
      const language = await loadLanguage(copy.path).catch((): Extension => []);
      if (!this.store.hasDraft(copy.project, copy.path)) {
        this.apply(copy, { file, language });
      }
    }
  }

  private apply(document: EditorDocument, { file, language }: DiskFile): void {
    if (!file) {
      return;
    }
    if (file.kind === 'unreadable') {
      document.state = null;
      document.scroll = null;
      document.saved = null;
      document.status.set(file.reason);
      document.revision.update((revision) => revision + 1);
      return;
    }
    const unchanged = document.saved && document.fingerprint === file.fingerprint;
    if (document.status() !== 'ready' || !unchanged) {
      this.replace(document, file, language);
    }
  }

  private replace(
    document: EditorDocument,
    file: { text: string; fingerprint: string },
    language: Extension,
  ): void {
    const { content, format } = parseTextContents(file.text);
    const { state, view } = document;
    let selection: EditorSelection | undefined;
    let scroll: StateEffect<unknown> | null = null;
    if (state) {
      const changes = state.changes(findTextChange(state.doc.toString(), content));
      selection = state.selection.map(changes);
      scroll = (view?.scrollSnapshot() ?? document.scroll)?.map(changes) ?? null;
    }
    document.format = format;
    document.fingerprint = file.fingerprint;
    document.saved = toText(content);
    document.scroll = scroll;
    document.state = this.createState(document, document.saved, language, selection);
    if (view) {
      view.setState(document.state);
      if (scroll) {
        view.dispatch({ effects: scroll });
      }
    }
    document.revision.update((revision) => revision + 1);
    document.status.set('ready');
  }

  private async load(document: EditorDocument): Promise<void> {
    const { project, path } = document;
    const draft = this.store.draftFor(project, path);
    const { file, language } = await readDisk(path);
    const disk = file?.kind === 'text' ? file : null;

    if (draft) {
      const unsaved = parseTextContents(draft.text);
      const original = disk?.fingerprint === draft.fingerprint ? parseTextContents(disk.text) : null;
      document.format = (original ?? unsaved).format;
      document.fingerprint = draft.fingerprint;
      document.saved = original && toText(original.content);
      document.state = this.createState(document, toText(unsaved.content), language);
    } else if (disk) {
      const { content, format } = parseTextContents(disk.text);
      document.format = format;
      document.fingerprint = disk.fingerprint;
      document.saved = toText(content);
      document.state = this.createState(document, document.saved, language);
    } else {
      if (isMissing(file)) {
        await this.closeIfDeleted(document);
      }
      document.status.set(file?.kind === 'unreadable' ? file.reason : 'failed');
      return;
    }
    document.status.set('ready');
  }

  private async closeIfDeleted({ project, path }: EditorDocument): Promise<void> {
    if ((await isFolderThere(project)) && !this.store.hasDraft(project, path)) {
      await this.store.closeTab(project, path);
    }
  }

  private createState(
    document: EditorDocument,
    doc: Text,
    language: Extension,
    selection?: EditorSelection,
  ): EditorState {
    return EditorState.create({
      doc,
      selection,
      extensions: [
        EDITOR_EXTENSIONS,
        language,
        EditorView.contentAttributes.of({ 'aria-label': `Contenido de ${fileName(document.path)}` }),
        EditorView.updateListener.of((update) => {
          if (update.startState !== document.state) {
            return;
          }
          document.state = update.state;
          if (update.docChanged) {
            this.keepUnsaved(document, update.state.doc);
          }
        }),
        EditorView.domEventHandlers({
          scroll: (_event, view) => {
            document.scroll = view.scrollSnapshot();
          },
        }),
      ],
    });
  }

  private keepUnsaved(document: EditorDocument, doc: Text): void {
    const { project, path, fingerprint, format } = document;
    if (document.saved?.eq(doc)) {
      void this.store.discardDraft(project, path);
      return;
    }
    this.store.setDraft({
      project,
      path,
      fingerprint,
      readText: () => formatTextContents(doc.toString(), format),
    });
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const result = this.queue.then(task);
    this.queue = result.catch(() => undefined);
    return result;
  }
}

function documentKey(project: string, path: string): string {
  return JSON.stringify([project, path]);
}

async function readDisk(path: string): Promise<DiskFile> {
  const [file, language] = await Promise.all([
    readTextFile(path).catch((): FileContents | null => null),
    loadLanguage(path).catch((): Extension => []),
  ]);
  return { file, language };
}

function isFolderThere(project: string): Promise<boolean> {
  return folderExists(project).catch(() => false);
}

function isMissing(file: FileContents | null): boolean {
  return file?.kind === 'unreadable' && file.reason === 'missing';
}

function toText(content: string): Text {
  return Text.of(content.split('\n'));
}
