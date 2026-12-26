import { Injectable, computed, signal } from '@angular/core';

import { findDraft, hasProjectDrafts, putDraft, removeDraft } from './files/drafts';
import { AppData, Draft, LoadProblem, PanelSide, PendingDraft, Theme } from './models';
import { setPanelWidth, togglePanel } from './projects/panel-widths';
import {
  activateProject,
  setExpandedFolders,
  setProjectCollapsed,
  moveProject,
  addProject,
  findProject,
  removeProject,
} from './projects/projects';
import { activateTab, activateTabNumber, closeTab, hasTab, openTab } from './projects/tabs';
import { setTheme } from './settings/theme';
import { DEFAULT_ZOOM, ZoomChange, changeZoom, setWheelZoom } from './settings/zoom';
import { runBeforeClosing } from './storage/app-closing';
import {
  copyDataFileAside,
  hasSetAsideData,
  readDataFile,
  setAsideDataFile,
  writeDataFile,
} from './storage/data-file';
import { deleteDraftFile, readDraftFiles, writeDraftFile } from './storage/draft-files';
import { createInitialData } from './storage/initial-data';
import { isEveryTabRead, parseStoredData } from './storage/stored-data';

export const DRAFT_DELAY_MS = 800;

type StoredState = 'complete' | 'doubtful' | 'setAside';

@Injectable({ providedIn: 'root' })
export class DataStore {
  private readonly dataState = signal(createInitialData());
  private readonly loadProblemState = signal<LoadProblem | null>(null);
  private readonly draftsState = signal<readonly PendingDraft[]>([]);
  private readonly draftFailedState = signal(false);
  private unwritten: readonly PendingDraft[] = [];
  private draftTimer: ReturnType<typeof setTimeout> | null = null;
  private canWriteDrafts = false;
  private queue: Promise<unknown> = Promise.resolve();
  private canSave = false;
  private readonly fileWrites = new Set<Promise<unknown>>();

  readonly hiddenPanels = computed(() => this.dataState().hiddenPanels ?? []);
  readonly zoom = computed(() => this.dataState().zoom ?? DEFAULT_ZOOM);
  readonly wheelZoom = computed(() => this.dataState().wheelZoom ?? false);
  readonly theme = computed(() => this.dataState().theme);
  readonly panelWidths = computed(() => this.dataState().panelWidths);
  readonly projects = computed(() => this.dataState().projects);
  readonly activeProject = computed(() => {
    const path = this.dataState().activeProject;
    return path === null ? null : findProject(this.projects(), path);
  });
  readonly loadProblem = this.loadProblemState.asReadonly();
  readonly draftFailed = this.draftFailedState.asReadonly();

  load(): Promise<void> {
    void runBeforeClosing(() => this.finishWriting()).catch(() => undefined);
    return this.enqueue(async () => {
      await this.readDrafts();
      try {
        await this.removeOrphanDrafts(await this.readStored());
        this.canSave = true;
      } catch (error) {
        this.canSave = false;
        this.loadProblemState.set({ kind: 'unreadable', reason: String(error) });
      }
    });
  }

  holdClosing<T>(write: Promise<T>): Promise<T> {
    this.fileWrites.add(write);
    const forget = () => this.fileWrites.delete(write);
    void write.then(forget, forget);
    return write;
  }

  setTheme(theme: Theme): Promise<boolean> {
    return this.commit((data) => setTheme(data, theme));
  }

  changeZoom(change: ZoomChange): Promise<boolean> {
    return this.commit((data) => changeZoom(data, change));
  }

  setWheelZoom(wheelZoom: boolean): Promise<boolean> {
    return this.commit((data) => setWheelZoom(data, wheelZoom));
  }

  setExpandedFolders(project: string, folders: readonly string[]): Promise<boolean> {
    return this.commit((data) => setExpandedFolders(data, project, folders));
  }

  addProject(path: string): Promise<boolean> {
    return this.commit((data) => addProject(data, path));
  }

  removeProject(path: string): Promise<boolean> {
    return this.commit((data) => removeProject(data, path));
  }

  togglePanel(side: PanelSide): Promise<boolean> {
    return this.commit((data) => togglePanel(data, side));
  }

  moveProject(path: string, index: number): Promise<boolean> {
    return this.commit((data) => moveProject(data, path, index));
  }

  setProjectCollapsed(path: string, collapsed: boolean): Promise<boolean> {
    return this.commit((data) => setProjectCollapsed(data, path, collapsed));
  }

  activateProject(path: string): Promise<boolean> {
    return this.commit((data) => activateProject(data, path));
  }


  openTab(project: string, path: string): Promise<boolean> {
    return this.commit((data) => openTab(data, project, path));
  }

  closeTab(project: string, path: string): Promise<boolean> {
    return this.commit((data) => closeTab(data, project, path));
  }

  activateTab(project: string, path: string): Promise<boolean> {
    return this.commit((data) => activateTab(data, project, path));
  }

  activateTabNumber(project: string, number: number): Promise<boolean> {
    return this.commit((data) => activateTabNumber(data, project, number));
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
    return this.enqueue(async () => {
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
    return this.enqueue(async () => {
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

  setPanelWidth(side: PanelSide, width: number): Promise<boolean> {
    return this.commit((data) => setPanelWidth(data, side, width));
  }

  private async readDrafts(): Promise<void> {
    try {
      const { drafts, damaged } = await readDraftFiles();
      this.draftsState.set(
        drafts.map(({ text, ...draft }) => ({ ...draft, readText: () => text })),
      );
      this.canWriteDrafts = true;
      if (damaged.length > 0) {
        this.loadProblemState.set({ kind: 'damagedDrafts', backupPaths: damaged });
      }
    } catch (error) {
      this.canWriteDrafts = false;
      this.loadProblemState.set({ kind: 'unreadableDrafts', reason: String(error) });
    }
  }

  private async readStored(): Promise<StoredState> {
    const file = await readDataFile();
    if (file.kind === 'missing') {
      return 'doubtful';
    }
    const stored = file.kind === 'found' ? file.data : null;
    const data = parseStoredData(stored);
    if (data) {
      this.dataState.set(data);
      return isEveryTabRead(stored, data) ? 'complete' : 'doubtful';
    }
    const backupPath = await setAsideDataFile();
    this.loadProblemState.set({ kind: 'damaged', backupPath });
    return 'setAside';
  }

  private async removeOrphanDrafts(stored: StoredState): Promise<void> {
    const orphans = this.draftsState().filter(
      ({ project, path }) => !hasTab(this.projects(), project, path),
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

  private async finishWriting(): Promise<void> {
    await Promise.allSettled(this.fileWrites);
    await this.flushDrafts();
  }

  private commit(change: (data: AppData) => AppData | null): Promise<boolean> {
    return this.enqueue(async () => {
      const data = change(this.dataState());
      if (!data || !this.canSave) {
        return false;
      }
      try {
        await writeDataFile(data);
      } catch {
        return false;
      }
      this.dataState.set(data);
      return true;
    });
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const result = this.queue.then(task);
    this.queue = result.catch(() => undefined);
    return result;
  }
}

function toDraft({ project, path, fingerprint, readText }: PendingDraft): Draft {
  return { project, path, fingerprint, text: readText() };
}
