import { Injectable, inject, signal } from '@angular/core';

import { parseTextContents } from '../../../../../data/files/contents/text-contents';
import { DraftsStore } from '../../../../../data/store/drafts-store';
import { TabsStore } from '../../../../../data/store/tabs-store';
import { DocumentStates } from '../contents/document-states';
import { DocumentUpdates } from '../contents/document-updates';
import { DocumentStatus, EditorDocument, toText } from '../contents/editor-document';
import { DocumentMoving } from '../moving/document-moving';
import { OpenDocuments } from '../registry/open-documents';
import { isFolderThere, isMissing, readDisk } from './disk-reading';

@Injectable({ providedIn: 'root' })
export class DocumentLoading {
  private readonly draftsStore = inject(DraftsStore);
  private readonly tabsStore = inject(TabsStore);
  private readonly documents = inject(OpenDocuments);
  private readonly states = inject(DocumentStates);
  private readonly updates = inject(DocumentUpdates);
  private readonly moving = inject(DocumentMoving);

  open(project: string, path: string): EditorDocument {
    const existing = this.documents.find(project, path);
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
    this.documents.add(document);
    document.loading = this.load(document);
    return document;
  }

  async closeIfDeleted({ project, path }: EditorDocument): Promise<void> {
    if (this.moving.isMovingAway(project, path)) {
      return;
    }
    if ((await isFolderThere(project)) && !this.draftsStore.hasDraft(project, path)) {
      await this.tabsStore.closeTab(project, path);
    }
  }

  private async load(document: EditorDocument): Promise<void> {
    const { project, path } = document;
    const draft = this.draftsStore.draftFor(project, path);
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
      document.state = this.states.createState(document, toText(unsaved.content), language);
      this.updates.noteNewer(document, read);
    } else if (disk) {
      const { content, format } = parseTextContents(disk.text);
      document.format = format;
      document.fingerprint = disk.fingerprint;
      document.saved = toText(content);
      document.state = this.states.createState(document, document.saved, language);
    } else {
      if (isMissing(file)) {
        await this.closeIfDeleted(document);
      }
      document.status.set(file?.kind === 'unreadable' ? file.reason : 'failed');
      return;
    }
    document.status.set('ready');
    this.documents.touch();
  }
}
