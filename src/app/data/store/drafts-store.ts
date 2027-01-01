import { inject, Injectable, signal } from '@angular/core';

import { hasTab } from '../projects/workspace/tabs';
import { findDraft, hasProjectDrafts, putDraft, removeDraft } from '../files/contents/drafts';
import { Draft, PendingDraft, Project } from '../models';
import { isAtOrInside, movePaths, movedPath } from '../projects/folders/moved-paths';
import { isSamePath } from '../values/paths/file-paths';
import { copyDataFileAside, hasSetAsideData, writeDataFile } from '../storage/data-file';
import { deleteDraftFile, readDraftFiles, writeDraftFile } from '../storage/draft-files';
import { StoreState } from './store-state';

export const DRAFT_DELAY_MS = 800;

export type StoredState = 'complete' | 'doubtful' | 'setAside';

@Injectable({ providedIn: 'root' })
export class DraftsStore {
  private readonly state = inject(StoreState);
  private readonly draftsState = signal<readonly PendingDraft[]>([]);
  private readonly draftFailedState = signal(false);
  private unwritten: readonly PendingDraft[] = [];
  private draftTimer: ReturnType<typeof setTimeout> | null = null;
  private canWriteDrafts = false;
  readonly draftFailed = this.draftFailedState.asReadonly();

  hasDraftsUnder(project: string, entry: string): boolean {
    return this.draftsState().some((draft) => isDraftUnder(draft, project, entry));
  }

  movePaths(project: string, from: string, to: string, moved: () => void): Promise<boolean> {
    return this.state.enqueue(async () => {
      const data = movePaths(this.state.data(), project, from, to);
      const occupied = this.draftsState().some(
        (draft) => isDraftUnder(draft, project, to) && !isDraftUnder(draft, project, from),
      );
      if (!data || occupied || !this.state.canSave) {
        return false;
      }
      const copies: Draft[] = [];
      try {
        for (const draft of this.draftsState()) {
          if (isDraftUnder(draft, project, from)) {
            const copy = { ...toDraft(draft), path: movedPath(draft.path, from, to)! };
            await writeDraftFile(copy);
            copies.push(copy);
          }
        }
        await writeDataFile(data);
      } catch {
        await deleteDraftFiles(copies);
        return false;
      }
      const left = this.draftsState().filter((draft) => isDraftUnder(draft, project, from));
      const renamed = left.map((draft) => ({ ...draft, path: movedPath(draft.path, from, to)! }));
      this.draftsState.update((drafts) => [
        ...drafts.filter((draft) => !left.includes(draft)),
        ...renamed,
      ]);
      this.unwritten = [
        ...this.unwritten.filter((draft) => !isDraftUnder(draft, project, from)),
        ...renamed,
      ];
      if (renamed.length > 0) {
        this.draftTimer ??= setTimeout(() => void this.flushDrafts(), DRAFT_DELAY_MS);
      }
      this.state.data.set(data);
      moved();
      await deleteDraftFiles([
        ...left,
        ...copies.filter((copy) => !this.hasDraft(copy.project, copy.path)),
      ]);
      return true;
    });
  }

  hasDraft(project: string, path: string): boolean {
    return findDraft(this.draftsState(), project, path) !== null;
  }

  hasProjectDrafts(project: string): boolean {
    return hasProjectDrafts(this.draftsState(), project);
  }

  draftFor(project: string, path: string): Draft | null {
    const draft = findDraft(this.draftsState(), project, path);
    return draft && toDraft(draft);
  }

  setDraft(draft: PendingDraft): void {
    this.draftsState.update((drafts) => putDraft(drafts, draft));
    const stored = findDraft(this.draftsState(), draft.project, draft.path) ?? draft;
    this.unwritten = putDraft(this.unwritten, stored);
    this.draftTimer ??= setTimeout(() => void this.flushDrafts(), DRAFT_DELAY_MS);
  }

  discardDraft(project: string, path: string): Promise<boolean> {
    const draft = findDraft(this.draftsState(), project, path);
    if (!draft) {
      return Promise.resolve(true);
    }
    this.draftsState.update((drafts) => removeDraft(drafts, project, path));
    this.unwritten = removeDraft(this.unwritten, project, path);
    return this.state.enqueue(async () => {
      if (findDraft(this.draftsState(), project, path)) {
        return true;
      }
      try {
        await deleteDraftFile(draft.project, draft.path);
        return true;
      } catch {
        return false;
      }
    });
  }

  async discardProjectDrafts(project: string): Promise<boolean> {
    const results = await Promise.all(
      this.draftsState()
        .filter((draft) => hasProjectDrafts([draft], project))
        .map((draft) => this.discardDraft(draft.project, draft.path)),
    );
    return results.every(Boolean);
  }

  flushDrafts(): Promise<boolean> {
    if (this.draftTimer !== null) {
      clearTimeout(this.draftTimer);
      this.draftTimer = null;
    }
    return this.state.enqueue(async () => {
      if (!this.canWriteDrafts) {
        return this.unwritten.length === 0;
      }
      let written = true;
      for (const { project, path } of this.unwritten) {
        const draft = findDraft(this.unwritten, project, path);
        if (!draft) {
          continue;
        }
        this.unwritten = removeDraft(this.unwritten, project, path);
        try {
          await writeDraftFile(toDraft(draft));
        } catch {
          written = false;
          if (!findDraft(this.unwritten, project, path) && this.hasDraft(project, path)) {
            this.unwritten = putDraft(this.unwritten, draft);
          }
        }
      }
      this.draftFailedState.set(!written);
      return written;
    });
  }

  async removeOrphanDrafts(projects: readonly Project[], stored: StoredState): Promise<void> {
    const orphans = this.draftsState().filter(
      ({ project, path }) => !hasTab(projects, project, path),
    );
    if (orphans.length === 0 || stored === 'setAside') {
      return;
    }
    if (stored === 'doubtful') {
      await copyDataFileAside();
      return;
    }
    if (await hasSetAsideData().catch(() => true)) {
      return;
    }
    for (const { project, path } of orphans) {
      try {
        await deleteDraftFile(project, path);
      } catch {
        continue;
      }
      this.draftsState.update((drafts) => removeDraft(drafts, project, path));
    }
  }

  async readDrafts(): Promise<void> {
    try {
      const { drafts, damaged } = await readDraftFiles();
      this.draftsState.set(
        drafts.map(({ text, ...draft }) => ({ ...draft, readText: () => text })),
      );
      this.canWriteDrafts = true;
      if (damaged.length > 0) {
        this.state.loadProblem.set({ kind: 'damagedDrafts', backupPaths: damaged });
      }
    } catch (error) {
      this.canWriteDrafts = false;
      this.state.loadProblem.set({ kind: 'unreadableDrafts', reason: error });
    }
  }
}

function isDraftUnder(draft: PendingDraft, project: string, entry: string): boolean {
  return isSamePath(draft.project, project) && isAtOrInside(draft.path, entry);
}

async function deleteDraftFiles(drafts: readonly { project: string; path: string }[]): Promise<void> {
  for (const { project, path } of drafts) {
    await deleteDraftFile(project, path).catch(() => undefined);
  }
}

function toDraft({ project, path, fingerprint, readText }: PendingDraft): Draft {
  return { project, path, fingerprint, text: readText() };
}
