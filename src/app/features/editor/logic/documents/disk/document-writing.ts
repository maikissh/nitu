import { Injectable, inject, signal } from '@angular/core';
import { Extension } from '@codemirror/state';

import { DataStore } from '../../../../../data/data-store';
import { formatTextContents } from '../../../../../data/files/contents/text-contents';
import { overwriteTextFile, saveTextFile } from '../../../../../data/files/contents/text-files';
import { FileContents, SaveResult } from '../../../../../data/models';
import { hasTab } from '../../../../../data/projects/workspace/tabs';
import { DraftsStore } from '../../../../../data/store/drafts-store';
import { ProjectsStore } from '../../../../../data/store/projects-store';
import { isSamePath } from '../../../../../data/values/paths/file-paths';
import { loadLanguage } from '../../view/setup/editor-languages';
import { DocumentEdits } from '../contents/document-edits';
import { DocumentUpdates } from '../contents/document-updates';
import { DiskOutcome, EditorDocument } from '../contents/editor-document';
import { DocumentMoving } from '../moving/document-moving';
import { DocumentQueue } from '../registry/document-queue';
import { OpenDocuments } from '../registry/open-documents';
import { isMissing, readDisk } from './disk-reading';
import { DocumentLoading } from './document-loading';

type Send = (path: string, text: string, fingerprint: string) => Promise<SaveResult>;

const DONE: DiskOutcome = { kind: 'done' };

@Injectable({ providedIn: 'root' })
export class DocumentWriting {
  private readonly dataStore = inject(DataStore);
  private readonly draftsStore = inject(DraftsStore);
  private readonly projectsStore = inject(ProjectsStore);
  private readonly documents = inject(OpenDocuments);
  private readonly edits = inject(DocumentEdits);
  private readonly updates = inject(DocumentUpdates);
  private readonly loading = inject(DocumentLoading);
  private readonly moving = inject(DocumentMoving);
  private readonly queue = inject(DocumentQueue);
  private readonly writeCount = signal(0);

  readonly writes = this.writeCount.asReadonly();

  save(project: string, path: string): Promise<DiskOutcome> {
    return this.writeInTurn(project, path, saveTextFile);
  }

  overwrite(project: string, path: string): Promise<DiskOutcome> {
    return this.writeInTurn(project, path, (target, text) => overwriteTextFile(target, text));
  }

  loadFromDisk(project: string, path: string): Promise<DiskOutcome> {
    return this.queue.enqueue(async (): Promise<DiskOutcome> => {
      const document = this.loading.open(project, path);
      await document.loading;
      const { file, language, stamp } = await readDisk(path);
      if (file?.kind !== 'text') {
        return { kind: 'unreadable', reason: file?.reason ?? 'failed' };
      }
      this.updates.replace(document, file, language, true);
      document.stamp = stamp;
      await this.draftsStore.discardDraft(project, path);
      return DONE;
    });
  }

  private writeInTurn(project: string, path: string, send: Send): Promise<DiskOutcome> {
    const since = this.moving.count;
    return this.dataStore.holdClosing(
      this.queue.enqueue(() =>
        this.write(project, this.moving.pathNow(project, path, since), send),
      ),
    );
  }

  private async write(project: string, path: string, send: Send): Promise<DiskOutcome> {
    const document = this.loading.open(project, path);
    await document.loading;
    this.edits.settle(document);
    if (!this.draftsStore.hasDraft(project, path)) {
      const disk = await readDisk(path);
      if (!isMissing(disk.file) || !document.state) {
        this.updates.apply(document, disk);
        return DONE;
      }
    }
    if (!document.state) {
      return { kind: 'unreadable', reason: 'failed' };
    }
    const doc = document.state.doc;
    const text = formatTextContents(doc.toString(), document.format);
    const previous = document.saved;
    document.saved = null;
    this.edits.keepUnsaved(document, doc);
    await this.draftsStore.flushDrafts();
    let result: SaveResult;
    try {
      result = await send(path, text, document.fingerprint);
    } catch (error) {
      document.saved = previous;
      return { kind: 'failed', reason: error };
    }
    if (result.kind === 'conflict') {
      document.saved = previous;
      return { kind: 'conflict' };
    }
    document.fingerprint = result.fingerprint;
    document.saved = doc;
    document.stamp = null;
    this.updates.forgetNewer(document);
    this.documents.noteChange(document);
    this.writeCount.update((count) => count + 1);
    if (hasTab(this.projectsStore.projects(), project, path)) {
      this.edits.keepUnsaved(document, document.state.doc);
    }
    await this.updateCopies(document, { kind: 'text', text, fingerprint: result.fingerprint });
    return DONE;
  }

  private async updateCopies(source: EditorDocument, file: FileContents): Promise<void> {
    for (const copy of this.documents.all()) {
      if (copy === source || !isSamePath(copy.path, source.path)) {
        continue;
      }
      await copy.loading;
      const language = await loadLanguage(copy.path).catch((): Extension => []);
      if (!this.draftsStore.hasDraft(copy.project, copy.path)) {
        this.updates.apply(copy, { file, language, stamp: null });
      }
    }
  }
}
