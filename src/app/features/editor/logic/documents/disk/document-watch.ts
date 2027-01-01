import { Injectable, inject } from '@angular/core';

import { statFiles } from '../../../../../data/files/contents/text-files';
import { FileStamp } from '../../../../../data/models';
import { hasTab } from '../../../../../data/projects/workspace/tabs';
import { DraftsStore } from '../../../../../data/store/drafts-store';
import { ProjectsStore } from '../../../../../data/store/projects-store';
import { TabsStore } from '../../../../../data/store/tabs-store';
import { isSamePath } from '../../../../../data/values/paths/file-paths';
import { HeldFolders } from '../../../../projects/logic/folders/held-folders';
import { DocumentUpdates } from '../contents/document-updates';
import { EditorDocument } from '../contents/editor-document';
import { DocumentQueue } from '../registry/document-queue';
import { OpenDocuments } from '../registry/open-documents';
import { formatStamp, isFolderThere, isMissing, readDisk } from './disk-reading';
import { DocumentLoading } from './document-loading';

@Injectable({ providedIn: 'root' })
export class DocumentWatch {
  private readonly held = inject(HeldFolders);
  private readonly draftsStore = inject(DraftsStore);
  private readonly projectsStore = inject(ProjectsStore);
  private readonly tabsStore = inject(TabsStore);
  private readonly documents = inject(OpenDocuments);
  private readonly updates = inject(DocumentUpdates);
  private readonly loading = inject(DocumentLoading);
  private readonly queue = inject(DocumentQueue);
  private checking: Promise<void> | null = null;

  refresh(): Promise<void> {
    return this.queue.enqueue(async () => {
      for (const document of this.documents.all()) {
        if (!this.held.isHeld(document.project) && (await isFolderThere(document.project))) {
          await this.reread(document);
        }
      }
    });
  }

  check(): Promise<void> {
    this.checking ??= this.queue
      .enqueue(() => this.checkActiveProject())
      .finally(() => {
        this.checking = null;
      });
    return this.checking;
  }

  private async checkActiveProject(): Promise<void> {
    const project = this.projectsStore.activeProject()?.path;
    if (!project || this.held.isHeld(project)) {
      return;
    }
    const loaded = this.documents
      .all()
      .filter(
        (document) => isSamePath(document.project, project) && document.status() !== 'loading',
      );
    if (loaded.length === 0 || !(await isFolderThere(project))) {
      return;
    }
    const stamps = await statFiles(loaded.map((document) => document.path));
    for (const [index, document] of loaded.entries()) {
      await this.checkDocument(document, stamps[index]);
    }
  }

  private async checkDocument(document: EditorDocument, stamp: FileStamp): Promise<void> {
    const { project, path } = document;
    if (stamp.kind === 'missing') {
      await this.noteMissing(document);
      return;
    }
    document.missed = false;
    if (stamp.kind === 'unknown') {
      return;
    }
    const outdated = document.newerOnDisk !== null && !this.draftsStore.hasDraft(project, path);
    if (formatStamp(stamp) === document.stamp && !outdated) {
      return;
    }
    const disk = await readDisk(path);
    if (isMissing(disk.file)) {
      await this.noteMissing(document);
    } else if (this.draftsStore.hasDraft(project, path)) {
      this.updates.noteNewer(document, disk);
    } else if (hasTab(this.projectsStore.projects(), project, path)) {
      this.updates.apply(document, disk);
    }
  }

  private async noteMissing(document: EditorDocument): Promise<void> {
    document.stamp = null;
    this.updates.forgetNewer(document);
    if (this.draftsStore.hasDraft(document.project, document.path)) {
      document.missed = false;
    } else if (!document.missed) {
      document.missed = true;
    } else if (hasTab(this.projectsStore.projects(), document.project, document.path)) {
      await this.loading.closeIfDeleted(document);
    }
  }

  private async reread(document: EditorDocument): Promise<void> {
    const { project, path } = document;
    if (this.draftsStore.hasDraft(project, path)) {
      return;
    }
    await document.loading;
    const disk = await readDisk(path);
    if (
      this.draftsStore.hasDraft(project, path) ||
      !hasTab(this.projectsStore.projects(), project, path)
    ) {
      return;
    }
    if (isMissing(disk.file)) {
      await this.tabsStore.closeTab(project, path);
    } else {
      this.updates.apply(document, disk);
    }
  }
}
