import { Injectable, inject, untracked } from '@angular/core';
import { EditorState, Extension, Text } from '@codemirror/state';
import { EditorView } from '@codemirror/view';

import { editorExtensions } from '../../view/setup/editor-extensions';
import { editorContentLabel } from '../../view/setup/editor-phrases';
import { OpenDocuments } from '../registry/open-documents';
import { DocumentAppearance } from './document-appearance';
import { DocumentEdits } from './document-edits';
import { EditorDocument } from './editor-document';

@Injectable({ providedIn: 'root' })
export class DocumentStates {
  private readonly documents = inject(OpenDocuments);
  private readonly appearance = inject(DocumentAppearance);
  private readonly edits = inject(DocumentEdits);

  createState(document: EditorDocument, doc: Text, language: Extension): EditorState {
    return EditorState.create({ doc, extensions: this.extensions(document, language) });
  }

  extensions(document: EditorDocument, language: Extension): Extension {
    return [
      editorExtensions(untracked(this.appearance.behaviour)),
      language,
      editorContentLabel(document.path),
      EditorView.updateListener.of((update) => {
        if (update.startState !== document.state) {
          return;
        }
        document.state = update.state;
        if (update.docChanged) {
          this.edits.keepUnsaved(document, update.state.doc);
          this.documents.touch();
        }
      }),
      EditorView.domEventHandlers({
        scroll: (_event, view) => {
          document.scroll = view.scrollSnapshot();
        },
      }),
    ];
  }
}
