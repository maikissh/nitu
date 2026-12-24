import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { fileName } from '../../../../data/values/paths/file-paths';
import { Button } from '../../../../shared/button/button';
import { Dialog } from '../../../../shared/dialog/dialog';
import { DocumentSaving } from '../../logic/document-saving';
import { EditorDocuments } from '../../logic/editor-documents';
import { TabClosing } from '../../logic/tab-closing';

@Component({
  selector: 'nt-editor-questions',
  imports: [Button, Dialog],
  templateUrl: './editor-questions.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(window:focus)': 'refresh()' },
})
export class EditorQuestions {
  private readonly documents = inject(EditorDocuments);

  protected readonly closing = inject(TabClosing);
  protected readonly saving = inject(DocumentSaving);
  protected readonly closingName = computed(() => {
    const file = this.closing.question();
    return file && fileName(file.path);
  });
  protected readonly conflictName = computed(() => {
    const file = this.saving.conflict();
    return file && fileName(file.path);
  });

  protected refresh(): Promise<void> {
    return this.documents.refresh();
  }
}
