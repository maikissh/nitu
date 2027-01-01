import { Injectable, inject } from '@angular/core';
import { Text } from '@codemirror/state';

import { EditorProblem } from '../../view/panels/editor-problems';
import { DocumentEdits } from '../contents/document-edits';
import { DocumentUpdates } from '../contents/document-updates';
import { ClosedDocument, DiskOutcome, EditorDocument, OpenText } from '../contents/editor-document';
import { DocumentLoading } from '../disk/document-loading';
import { DocumentWatch } from '../disk/document-watch';
import { DocumentWriting } from '../disk/document-writing';
import { DocumentMoving } from '../moving/document-moving';
import { DocumentQueue } from './document-queue';
import { OpenDocuments } from './open-documents';

@Injectable({ providedIn: 'root' })
export class EditorDocuments {
  private readonly documents = inject(OpenDocuments);
  private readonly edits = inject(DocumentEdits);
  private readonly updates = inject(DocumentUpdates);
  private readonly loading = inject(DocumentLoading);
  private readonly watch = inject(DocumentWatch);
  private readonly writing = inject(DocumentWriting);
  private readonly moving = inject(DocumentMoving);
  private readonly queue = inject(DocumentQueue);

  readonly writes = this.writing.writes;
  readonly texts = this.documents.texts;

  get changes(): number {
    return this.documents.changes;
  }

  open(project: string, path: string): EditorDocument {
    return this.loading.open(project, path);
  }

  openTexts(): OpenText[] {
    return this.documents.openTexts();
  }

  onClose(listener: (document: ClosedDocument) => void): () => void {
    return this.documents.onClose(listener);
  }

  showProblems(
    project: string,
    path: string,
    text: Text,
    problems: readonly EditorProblem[],
  ): void {
    this.documents.showProblems(project, path, text, problems);
  }

  edit(document: EditorDocument, content: string): void {
    this.edits.edit(document, content);
  }

  editing(document: EditorDocument, read: () => string, flush: () => void): void {
    this.edits.editing(document, read, flush);
  }

  settle(document: EditorDocument): void {
    this.edits.settle(document);
  }

  settled(): Promise<void> {
    return this.queue.enqueue(async () => undefined);
  }

  refresh(): Promise<void> {
    return this.watch.refresh();
  }

  check(): Promise<void> {
    return this.watch.check();
  }

  keepMine(document: EditorDocument): void {
    this.updates.keepMine(document);
  }

  save(project: string, path: string): Promise<DiskOutcome> {
    return this.writing.save(project, path);
  }

  overwrite(project: string, path: string): Promise<DiskOutcome> {
    return this.writing.overwrite(project, path);
  }

  loadFromDisk(project: string, path: string): Promise<DiskOutcome> {
    return this.writing.loadFromDisk(project, path);
  }

  relocate(
    project: string,
    from: string,
    transfer: () => Promise<string>,
    revert: (moved: string) => Promise<unknown>,
  ): Promise<string> {
    return this.moving.relocate(project, from, transfer, revert);
  }
}
