import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  linkedSignal,
} from '@angular/core';

import { fileName } from '../../../../data/values/paths/file-paths';
import { Button } from '../../../../shared/button/button';
import { Dialog } from '../../../../shared/dialog/dialog';
import { texts } from '../../../../texts/texts';
import { DocumentSaving } from '../../logic/documents/disk/document-saving';
import { EditorDocuments } from '../../logic/documents/registry/editor-documents';
import { TabClosing } from '../../logic/tabs/tab-closing';

const CHECK_MS = 2000;

@Component({
  selector: 'nt-editor-questions',
  imports: [Button, Dialog],
  templateUrl: './editor-questions.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(window:focus)': 'refresh()' },
})
export class EditorQuestions {
  protected readonly texts = texts;
  private readonly documents = inject(EditorDocuments);

  protected readonly closing = inject(TabClosing);
  protected readonly saving = inject(DocumentSaving);
  protected readonly closingName = computed(() => {
    const file = this.closing.question();
    return file && fileName(file.path);
  });
  protected readonly stopAsking = linkedSignal({
    source: () => this.closing.pinnedQuestion(),
    computation: () => false,
  });
  protected readonly conflictName = computed(() => {
    const file = this.saving.conflict();
    return file && fileName(file.path);
  });

  constructor() {
    const timer = setInterval(() => {
      if (document.hasFocus()) {
        void this.documents.check().catch(() => undefined);
      }
    }, CHECK_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  protected refresh(): Promise<void> {
    return this.documents.refresh();
  }
}
