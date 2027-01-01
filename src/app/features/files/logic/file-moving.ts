import { Injectable, computed, inject, signal } from '@angular/core';

import { texts } from '../../../texts/texts';
import { failureText } from '../../../texts/failures';
import { moveEntry, renameEntry } from '../../../data/files/actions/file-actions';
import {
  fileName,
  isSamePath,
  parentFolder,
  relativePath,
} from '../../../data/values/paths/file-paths';
import { EditorDocuments } from '../../editor/logic/documents/registry/editor-documents';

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

type MoveOutcome =
  | { kind: 'moved' | 'moved-back'; name: string; folder: string }
  | { kind: 'error'; error: unknown };

interface Undo {
  project: string;
  path: string;
  folder: string;
}

@Injectable({ providedIn: 'root' })
export class FileMoving {
  private readonly documents = inject(EditorDocuments);
  private readonly noticeState = signal<MoveOutcome | null>(null);
  private readonly relocatedState = signal<Relocation | null>(null);
  private readonly movingState = signal(false);
  private undoable: Undo | null = null;
  private noticeTimer: ReturnType<typeof setTimeout> | undefined;

  readonly notice = computed<MoveNotice | null>(() => {
    const outcome = this.noticeState();
    if (!outcome) {
      return null;
    }
    if (outcome.kind === 'error') {
      return { message: failureText(outcome.error), failed: true, undo: false };
    }
    const { moved, movedBack } = texts().files;
    const undo = outcome.kind === 'moved';
    const message = (undo ? moved : movedBack)(outcome.name, outcome.folder);
    return { message, failed: false, undo };
  });
  readonly relocated = this.relocatedState.asReadonly();
  readonly moving = this.movingState.asReadonly();

  async move(project: string, path: string, folder: string): Promise<string | null> {
    const moved = await this.transfer(project, path, folder);
    if (moved !== null) {
      this.undoable = { project, path: moved, folder: parentFolder(path) };
      this.tell({ kind: 'moved', name: fileName(path), folder: folderLabel(project, folder) });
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
      this.tell({ kind: 'moved-back', name: fileName(path), folder: folderLabel(project, folder) });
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
      this.tell({ kind: 'error', error });
      return null;
    } finally {
      this.movingState.set(false);
    }
  }

  private tell(outcome: MoveOutcome): void {
    clearTimeout(this.noticeTimer);
    this.noticeState.set(outcome);
    this.noticeTimer = setTimeout(() => this.noticeState.set(null), MOVE_NOTICE_MS);
  }
}

function folderLabel(project: string, folder: string): string {
  return isSamePath(project, folder) ? fileName(project) : relativePath(folder, project);
}
