import { Injectable, inject } from '@angular/core';
import { Text } from '@codemirror/state';

import { formatTextContents } from '../../../../../data/files/contents/text-contents';
import { hasTab } from '../../../../../data/projects/workspace/tabs';
import { DraftsStore } from '../../../../../data/store/drafts-store';
import { ProjectsStore } from '../../../../../data/store/projects-store';
import { OpenDocuments } from '../registry/open-documents';
import { EditorDocument } from './editor-document';
import { findTextChange } from './text-change';

@Injectable({ providedIn: 'root' })
export class DocumentEdits {
  private readonly draftsStore = inject(DraftsStore);
  private readonly projectsStore = inject(ProjectsStore);
  private readonly documents = inject(OpenDocuments);

  edit(document: EditorDocument, content: string): void {
    const settling = !!document.settle;
    document.settle = null;
    const { state, view } = document;
    const current = state?.doc.toString();
    if (!state || current === undefined || current === content) {
      if (settling && state) {
        this.keepUnsaved(document, state.doc);
        this.documents.touch();
      }
      return;
    }
    const transaction = state.update({ changes: findTextChange(current, content) });
    if (view) {
      view.dispatch(transaction);
      return;
    }
    document.state = transaction.state;
    this.keepUnsaved(document, transaction.state.doc);
    this.documents.touch();
  }

  editing(document: EditorDocument, read: () => string, flush: () => void): void {
    document.settle = flush;
    const { project, path, fingerprint, format } = document;
    this.draftsStore.setDraft({
      project,
      path,
      fingerprint,
      readText: () =>
        formatTextContents(document.settle ? read() : document.state!.doc.toString(), format),
    });
    this.documents.touch();
  }

  settle(document: EditorDocument): void {
    const flush = document.settle;
    if (!flush) {
      return;
    }
    if (!hasTab(this.projectsStore.projects(), document.project, document.path)) {
      document.settle = null;
      return;
    }
    flush();
    document.settle = null;
    if (document.state) {
      this.keepUnsaved(document, document.state.doc);
      this.documents.touch();
    }
  }

  keepUnsaved(document: EditorDocument, doc: Text): void {
    const { project, path, fingerprint, format } = document;
    if (document.saved?.eq(doc)) {
      void this.draftsStore.discardDraft(project, path);
      return;
    }
    this.draftsStore.setDraft({
      project,
      path,
      fingerprint,
      readText: () => formatTextContents(doc.toString(), format),
    });
  }
}
