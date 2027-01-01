import { signal, untracked } from '@angular/core';
import { isolateHistory } from '@codemirror/commands';
import { EditorState, Extension, Text, Transaction } from '@codemirror/state';
import { EditorView } from '@codemirror/view';

import {
  formatTextContents,
  parseTextContents,
} from '../../../../../data/files/contents/text-contents';
import { UnreadableReason } from '../../../../../data/models';
import { isAtOrInside } from '../../../../../data/projects/folders/moved-paths';
import { hasTab } from '../../../../../data/projects/workspace/tabs';
import { isSamePath } from '../../../../../data/values/paths/file-paths';
import { editorExtensions } from '../../view/setup/editor-extensions';
import { editorContentLabel } from '../../view/setup/editor-phrases';
import { findLineChanges, trimChange } from './text-change';
import { DiskFile, DocumentStatus, EditorDocument, documentKey, toText } from './editor-document';
import { isFolderThere, isMissing, readDisk } from '../disk/disk-reading';
import { DocumentRegistry } from '../registry/document-registry';

const CHANGED_CONTENTS: readonly UnreadableReason[] = ['notText', 'notUtf8', 'tooLarge'];

export abstract class DocumentContents extends DocumentRegistry {
  editing(document: EditorDocument, read: () => string, flush: () => void): void {
    document.settle = flush;
    const { project, path, fingerprint, format } = document;
    this.store.setDraft({
      project,
      path,
      fingerprint,
      readText: () =>
        formatTextContents(document.settle ? read() : document.state!.doc.toString(), format),
    });
    this.touch();
  }

  settle(document: EditorDocument): void {
    const flush = document.settle;
    if (!flush) {
      return;
    }
    if (!hasTab(this.store.projects(), document.project, document.path)) {
      document.settle = null;
      return;
    }
    flush();
    document.settle = null;
    if (document.state) {
      this.keepUnsaved(document, document.state.doc);
      this.touch();
    }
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
      changedOnDisk: signal(false),
      stamp: null,
      change: 0,
      missed: false,
      newerOnDisk: null,
      dismissed: null,
      state: null,
      scroll: null,
      formattedScroll: 0,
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

  protected noteNewer(document: EditorDocument, { file, stamp }: DiskFile): void {
    const version =
      file?.kind === 'text'
        ? file.fingerprint
        : file && CHANGED_CONTENTS.includes(file.reason)
          ? `${file.reason} ${stamp}`
          : null;
    if (version === null) {
      return;
    }
    document.stamp = stamp;
    document.newerOnDisk = version === document.fingerprint ? null : version;
    if (document.dismissed !== version) {
      document.dismissed = null;
    }
    document.changedOnDisk.set(document.newerOnDisk !== null && document.dismissed === null);
  }

  protected forgetNewer(document: EditorDocument): void {
    document.newerOnDisk = null;
    document.dismissed = null;
    document.changedOnDisk.set(false);
  }

  protected apply(document: EditorDocument, { file, language, stamp }: DiskFile): void {
    if (!file) {
      return;
    }
    document.stamp = stamp;
    this.forgetNewer(document);
    if (file.kind === 'unreadable') {
      document.state = null;
      document.scroll = null;
      document.saved = null;
      document.status.set(file.reason);
      document.revision.update((revision) => revision + 1);
      this.touch();
      return;
    }
    const unchanged = document.saved && document.fingerprint === file.fingerprint;
    if (document.status() !== 'ready' || !unchanged) {
      this.replace(document, file, language);
    }
  }

  protected replace(
    document: EditorDocument,
    file: { text: string; fingerprint: string },
    language: Extension,
    undoable = false,
  ): void {
    this.settle(document);
    const { content, format } = parseTextContents(file.text);
    document.format = format;
    document.fingerprint = file.fingerprint;
    document.saved = toText(content);
    this.forgetNewer(document);
    const reread = !!document.state;
    if (reread) {
      this.applyFromDisk(document, content, undoable);
    } else {
      document.state = this.createState(document, document.saved, language);
      document.view?.setState(document.state);
    }
    document.revision.update((revision) => revision + 1);
    document.status.set('ready');
    if (reread) {
      this.noteChange(document);
    } else {
      this.touch();
    }
  }

  protected applyFromDisk(document: EditorDocument, content: string, undoable: boolean): void {
    const { view } = document;
    const state = document.state!;
    const before = state.doc.toString();
    const lines = findLineChanges(before, content);
    const changes = state.changes(lines);
    const selection = state.selection.map(
      state.changes(lines.map((change) => trimChange(before, change))),
    );
    const scroll = (view?.scrollSnapshot() ?? document.scroll)?.map(changes) ?? null;
    const annotations = undoable ? isolateHistory.of('full') : Transaction.addToHistory.of(false);
    const spec = { changes, selection, annotations };
    document.scroll = scroll;
    if (view) {
      view.dispatch(spec);
      if (scroll) {
        view.dispatch({ effects: scroll });
      }
    } else {
      document.state = state.update(spec).state;
    }
  }

  protected async load(document: EditorDocument): Promise<void> {
    const { project, path } = document;
    const draft = this.store.draftFor(project, path);
    const read = await readDisk(path);
    const { file, language, stamp } = read;
    const disk = file?.kind === 'text' ? file : null;
    document.stamp = file ? stamp : null;

    if (draft) {
      const unsaved = parseTextContents(draft.text);
      const original = disk?.fingerprint === draft.fingerprint ? parseTextContents(disk.text) : null;
      document.format = (original ?? unsaved).format;
      document.fingerprint = draft.fingerprint;
      document.saved = original && toText(original.content);
      document.state = this.createState(document, toText(unsaved.content), language);
      this.noteNewer(document, read);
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
    this.touch();
  }

  protected async closeIfDeleted({ project, path }: EditorDocument): Promise<void> {
    const moving = this.relocating;
    if (moving && isSamePath(moving.project, project) && isAtOrInside(path, moving.from)) {
      return;
    }
    if ((await isFolderThere(project)) && !this.store.hasDraft(project, path)) {
      await this.store.closeTab(project, path);
    }
  }

  protected createState(document: EditorDocument, doc: Text, language: Extension): EditorState {
    return EditorState.create({ doc, extensions: this.extensions(document, language) });
  }

  protected extensions(document: EditorDocument, language: Extension): Extension {
    return [
      editorExtensions(untracked(this.behaviour)),
      language,
      editorContentLabel(document.path),
      EditorView.updateListener.of((update) => {
        if (update.startState !== document.state) {
          return;
        }
        document.state = update.state;
        if (update.docChanged) {
          this.keepUnsaved(document, update.state.doc);
          this.touch();
        }
      }),
      EditorView.domEventHandlers({
        scroll: (_event, view) => {
          document.scroll = view.scrollSnapshot();
        },
      }),
    ];
  }

  protected keepUnsaved(document: EditorDocument, doc: Text): void {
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
}
