import { Injectable, inject, signal } from '@angular/core';

import { moveEntry, renameEntry } from '../../../data/files/actions/file-actions';
import {
  fileName,
  isSamePath,
  parentFolder,
} from '../../../data/values/paths/file-paths';
import { EditorDocuments } from '../../editor/logic/documents/editor-documents';

export const MOVE_NOTICE_MS = 10_000;

export interface Relocation {
  project: string;
  from: string;
  to: string;
}

export interface MoveNotice {
  message: string;
  failed: boolean;
  undo: boolean;
}

interface Undo {
  project: string;
  path: string;
  folder: string;
}

@Injectable({ providedIn: 'root' })
export class FileMoving {
  private readonly documents = inject(EditorDocuments);
  private readonly noticeState = signal<MoveNotice | null>(null);
  private readonly relocatedState = signal<Relocation | null>(null);
  private readonly movingState = signal(false);
  private undoable: Undo | null = null;
  private noticeTimer: ReturnType<typeof setTimeout> | undefined;

  readonly notice = this.noticeState.asReadonly();
  readonly relocated = this.relocatedState.asReadonly();
  readonly moving = this.movingState.asReadonly();

  async move(project: string, path: string, folder: string): Promise<string | null> {
    const moved = await this.transfer(project, path, folder);
    if (moved !== null) {
      this.undoable = { project, path: moved, folder: parentFolder(path) };
      this.tell(`«${fileName(path)}» se ha movido a ${folderLabel(project, folder)}`, false, true);
    }
    return moved;
  }

  async undo(): Promise<void> {
    const undo = this.undoable;
    if (!undo || this.movingState()) {
      return;
    }
    this.dismiss();
    const { project, path, folder } = undo;
    if ((await this.transfer(project, path, folder)) !== null) {
      this.tell(`«${fileName(path)}» ha vuelto a ${folderLabel(project, folder)}`);
    }
  }

  async rename(project: string, path: string, name: string): Promise<string> {
    const moved = await this.documents.relocate(
      project,
      path,
      () => renameEntry(path, name),
      (renamed) => renameEntry(renamed, fileName(path)),
    );
    this.relocatedState.set({ project, from: path, to: moved });
    return moved;
  }

  dismiss(): void {
    clearTimeout(this.noticeTimer);
    this.undoable = null;
    this.noticeState.set(null);
  }

  private async transfer(project: string, path: string, folder: string): Promise<string | null> {
    if (this.movingState() || isSamePath(folder, parentFolder(path))) {
      return null;
    }
    this.movingState.set(true);
    this.dismiss();
    try {
      const moved = await this.documents.relocate(
        project,
        path,
        () => moveEntry(project, path, folder),
        (target) => moveEntry(project, target, parentFolder(path)),
      );
      this.relocatedState.set({ project, from: path, to: moved });
      return moved;
    } catch (error) {
      this.tell(String(error), true);
      return null;
    } finally {
      this.movingState.set(false);
    }
  }

  private tell(message: string, failed = false, undo = false): void {
    clearTimeout(this.noticeTimer);
    this.noticeState.set({ message, failed, undo });
    this.noticeTimer = setTimeout(() => this.noticeState.set(null), MOVE_NOTICE_MS);
  }
}

function folderLabel(project: string, folder: string): string {
  return isSamePath(project, folder) ? fileName(project) : folder.slice(project.length + 1);
}
