import { inject } from '@angular/core';

import { statFiles } from '../../../../../data/files/contents/text-files';
import { FileStamp } from '../../../../../data/models';
import { hasTab } from '../../../../../data/projects/workspace/tabs';
import { isSamePath } from '../../../../../data/values/paths/file-paths';
import { HeldFolders } from '../../../../projects/logic/folders/held-folders';
import { EditorDocument } from '../contents/editor-document';
import { formatStamp, isFolderThere, isMissing, readDisk } from './disk-reading';
import { DocumentContents } from '../contents/document-contents';

export abstract class DocumentWatch extends DocumentContents {
  private readonly held = inject(HeldFolders);

  settled(): Promise<void> {
    return this.enqueue(async () => undefined);
  }

  refresh(): Promise<void> {
    return this.enqueue(async () => {
      for (const document of [...this.documents.values()]) {
        if (!this.held.isHeld(document.project) && (await isFolderThere(document.project))) {
          await this.reread(document);
        }
      }
    });
  }

  check(): Promise<void> {
    this.checking ??= this.enqueue(() => this.checkActiveProject()).finally(() => {
      this.checking = null;
    });
    return this.checking;
  }

  keepMine(document: EditorDocument): void {
    document.dismissed = document.newerOnDisk;
    document.changedOnDisk.set(false);
  }

  protected async checkActiveProject(): Promise<void> {
    const project = this.store.activeProject()?.path;
    if (!project || this.held.isHeld(project)) {
      return;
    }
    const loaded = [...this.documents.values()].filter(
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

  protected async checkDocument(document: EditorDocument, stamp: FileStamp): Promise<void> {
    const { project, path } = document;
    if (stamp.kind === 'missing') {
      await this.noteMissing(document);
      return;
    }
    document.missed = false;
    if (stamp.kind === 'unknown') {
      return;
    }
    const outdated = document.newerOnDisk !== null && !this.store.hasDraft(project, path);
    if (formatStamp(stamp) === document.stamp && !outdated) {
      return;
    }
    const disk = await readDisk(path);
    if (isMissing(disk.file)) {
      await this.noteMissing(document);
    } else if (this.store.hasDraft(project, path)) {
      this.noteNewer(document, disk);
    } else if (hasTab(this.store.projects(), project, path)) {
      this.apply(document, disk);
    }
  }

  protected async noteMissing(document: EditorDocument): Promise<void> {
    document.stamp = null;
    this.forgetNewer(document);
    if (this.store.hasDraft(document.project, document.path)) {
      document.missed = false;
    } else if (!document.missed) {
      document.missed = true;
    } else if (hasTab(this.store.projects(), document.project, document.path)) {
      await this.closeIfDeleted(document);
    }
  }

  protected async reread(document: EditorDocument): Promise<void> {
    const { project, path } = document;
    if (this.store.hasDraft(project, path)) {
      return;
    }
    await document.loading;
    const disk = await readDisk(path);
    if (this.store.hasDraft(project, path) || !hasTab(this.store.projects(), project, path)) {
      return;
    }
    if (isMissing(disk.file)) {
      await this.store.closeTab(project, path);
    } else {
      this.apply(document, disk);
    }
  }
}
