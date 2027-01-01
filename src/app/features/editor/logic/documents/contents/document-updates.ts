import { Injectable, inject } from '@angular/core';
import { isolateHistory } from '@codemirror/commands';
import { Extension, Transaction } from '@codemirror/state';

import { parseTextContents } from '../../../../../data/files/contents/text-contents';
import { UnreadableReason } from '../../../../../data/models';
import { OpenDocuments } from '../registry/open-documents';
import { DocumentEdits } from './document-edits';
import { DocumentStates } from './document-states';
import { DiskFile, EditorDocument, toText } from './editor-document';
import { findLineChanges, trimChange } from './text-change';

const CHANGED_CONTENTS: readonly UnreadableReason[] = ['notText', 'notUtf8', 'tooLarge'];

@Injectable({ providedIn: 'root' })
export class DocumentUpdates {
  private readonly documents = inject(OpenDocuments);
  private readonly edits = inject(DocumentEdits);
  private readonly states = inject(DocumentStates);

  noteNewer(document: EditorDocument, { file, stamp }: DiskFile): void {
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

  keepMine(document: EditorDocument): void {
    document.dismissed = document.newerOnDisk;
    document.changedOnDisk.set(false);
  }

  forgetNewer(document: EditorDocument): void {
    document.newerOnDisk = null;
    document.dismissed = null;
    document.changedOnDisk.set(false);
  }

  apply(document: EditorDocument, { file, language, stamp }: DiskFile): void {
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
      this.documents.touch();
      return;
    }
    const unchanged = document.saved && document.fingerprint === file.fingerprint;
    if (document.status() !== 'ready' || !unchanged) {
      this.replace(document, file, language);
    }
  }

  replace(
    document: EditorDocument,
    file: { text: string; fingerprint: string },
    language: Extension,
    undoable = false,
  ): void {
    this.edits.settle(document);
    const { content, format } = parseTextContents(file.text);
    document.format = format;
    document.fingerprint = file.fingerprint;
    document.saved = toText(content);
    this.forgetNewer(document);
    const reread = !!document.state;
    if (reread) {
      this.applyFromDisk(document, content, undoable);
    } else {
      document.state = this.states.createState(document, document.saved, language);
      document.view?.setState(document.state);
    }
    document.revision.update((revision) => revision + 1);
    document.status.set('ready');
    if (reread) {
      this.documents.noteChange(document);
    } else {
      this.documents.touch();
    }
  }

  private applyFromDisk(document: EditorDocument, content: string, undoable: boolean): void {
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
}
