import { Injectable, computed, signal } from '@angular/core';

import { setFileFormatted } from './files/formatted-files';
import { setIssueBoard } from './issues/issue-board';
import { findDraft, hasProjectDrafts, putDraft, removeDraft } from './files/drafts';
import {
  AgentId,
  AgentSettings,
  AlertSettings,
  LanguageId,
  AppData,
  Draft,
  EditorSettings,
  IssueBoard,
  LoadProblem,
  PanelSide,
  PendingDraft,
  QuickCommand,
  SplitDirection,
  TabAgent,
  TerminalSettings,
  Theme,
} from './models';
import { isAtOrInside, movePaths, movedPath } from './projects/moved-paths';
import { setPanelWidth, togglePanel } from './projects/panel-widths';
import {
  activateProject,
  setExpandedFolders,
  setProjectCollapsed,
  moveProject,
  addProject,
  findProject,
  removeProject,
  setRemoveProjectUnasked,
} from './projects/projects';
import { ProjectAppearance, setProjectAppearance } from './projects/project-appearance';
import { setProjectName } from './projects/project-name';
import { setErrorCheck, stopAskingErrorCheck } from './projects/error-check';
import {
  activateTab,
  activateTabNumber,
  activateZone,
  closeTab,
  endAgentTab,
  findTerminal,
  hasTab,
  isAgentTab,
  moveTabToZone,
  openDiffTab,
  openTab,
  openTabBehind,
  openTerminalTab,
  resizeZoneBorder,
  setTerminalFolder,
  splitWithTab,
  splitWithTerminal,
  updateAgentTab,
  useAgentTab,
} from './projects/tabs';
import { isSamePath } from './values/paths/file-paths';
import { chooseAgents, setAgentSettings } from './settings/agent-settings';
import {
  addLanguages,
  removeLanguages,
  setAskErrorCheck,
  setLanguagesChosen,
} from './settings/language-settings';
import { alertSettings, setAlertSettings } from './settings/alert-settings';
import { editorSettings, setEditorSettings } from './settings/editor-settings';
import { setTerminalSettings, terminalSettings } from './settings/terminal-settings';
import { setReduceMotion } from './settings/motion';
import { setTheme } from './settings/theme';
import { ClaudeUsage } from './terminals/claude-usage';
import {
  deleteQuickCommand,
  duplicateQuickCommand,
  saveQuickCommand,
} from './terminals/quick-commands';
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

const NO_LANGUAGES: readonly LanguageId[] = [];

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
  private readonly closingTasks: (() => Promise<unknown>)[] = [];

  readonly hiddenPanels = computed(() => this.dataState().hiddenPanels ?? []);
  readonly zoom = computed(() => this.dataState().zoom ?? DEFAULT_ZOOM);
  readonly wheelZoom = computed(() => this.dataState().wheelZoom ?? false);
  readonly reduceMotion = computed(() => this.dataState().reduceMotion ?? false);
  readonly editorFontSize = computed(() => editorSettings(this.dataState()).fontSize);
  readonly lineWrapping = computed(() => editorSettings(this.dataState()).lineWrapping);
  readonly tabSize = computed(() => editorSettings(this.dataState()).tabSize);
  readonly terminalFont = computed(() => terminalSettings(this.dataState()).font);
  readonly terminalFontSize = computed(() => terminalSettings(this.dataState()).fontSize);
  readonly agentSettings = computed(() => this.dataState().agents ?? {});
  readonly agentsChosen = computed(
    () =>
      this.dataState().agentsChosen === true ||
      Object.values(this.agentSettings()).some((settings) => settings.hidden),
  );
  readonly languages = computed(() => this.dataState().languages ?? NO_LANGUAGES);
  readonly languagesChosen = computed(() => this.dataState().languagesChosen === true);
  readonly askErrorCheck = computed(() => this.dataState().askErrorCheck === true);
  readonly removeProjectUnasked = computed(() => this.dataState().removeProjectUnasked === true);
  readonly claudeUsage = computed(() => this.dataState().claudeUsage);
  readonly usageRemaining = computed(() => this.dataState().usageRemaining ?? false);
  readonly alerts = computed(() => alertSettings(this.dataState()));
  readonly formattedFiles = computed(() => this.dataState().formattedFiles ?? []);
  readonly quickCommands = computed(() => this.dataState().quickCommands ?? []);
  readonly lastQuickCommand = computed(() => this.dataState().lastQuickCommand);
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

  beforeClosing(task: () => Promise<unknown>): void {
    this.closingTasks.push(task);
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

  setReduceMotion(reduceMotion: boolean): Promise<boolean> {
    return this.commit((data) => setReduceMotion(data, reduceMotion));
  }

  setEditorSettings(changes: Partial<EditorSettings>): Promise<boolean> {
    return this.commit((data) => setEditorSettings(data, changes));
  }

  setTerminalSettings(changes: Partial<TerminalSettings>): Promise<boolean> {
    return this.commit((data) => setTerminalSettings(data, changes));
  }

  setExpandedFolders(project: string, folders: readonly string[]): Promise<boolean> {
    return this.commit((data) => setExpandedFolders(data, project, folders));
  }

  addProject(path: string): Promise<boolean> {
    return this.commit((data) => addProject(data, path));
  }

  setRemoveProjectUnasked(unasked: boolean): Promise<boolean> {
    return this.commit((data) => setRemoveProjectUnasked(data, unasked));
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

  setProjectName(path: string, name: string): Promise<boolean> {
    return this.commit((data) => setProjectName(data, path, name));
  }

  setProjectAppearance(path: string, changes: Partial<ProjectAppearance>): Promise<boolean> {
    return this.commit((data) => setProjectAppearance(data, path, changes));
  }

  setErrorCheck(path: string, checkErrors: boolean): Promise<boolean> {
    return this.commit((data) => setErrorCheck(data, path, checkErrors));
  }

  stopAskingErrorCheck(path: string): Promise<boolean> {
    return this.commit((data) => stopAskingErrorCheck(data, path));
  }

  setAskErrorCheck(askErrorCheck: boolean): Promise<boolean> {
    return this.commit((data) => setAskErrorCheck(data, askErrorCheck));
  }

  addLanguages(languages: readonly LanguageId[]): Promise<boolean> {
    return this.commit((data) => addLanguages(data, languages));
  }

  removeLanguages(languages: readonly LanguageId[]): Promise<boolean> {
    return this.commit((data) => removeLanguages(data, languages));
  }

  setLanguagesChosen(): Promise<boolean> {
    return this.commit(setLanguagesChosen);
  }

  setIssueBoard(path: string, board: IssueBoard | null): Promise<boolean> {
    return this.commit((data) => setIssueBoard(data, path, board));
  }

  activateProject(path: string): Promise<boolean> {
    return this.commit((data) => activateProject(data, path));
  }

  openTab(project: string, path: string): Promise<boolean> {
    return this.commit((data) => openTab(data, project, path));
  }

  openDiffTab(project: string, path: string, previousPath: string | null): Promise<boolean> {
    return this.commit((data) => openDiffTab(data, project, path, previousPath));
  }

  openTabBehind(project: string, path: string): Promise<boolean> {
    return this.commit((data) => openTabBehind(data, project, path));
  }

  setAgentSettings(agent: AgentId, settings: AgentSettings): Promise<boolean> {
    return this.commit((data) => setAgentSettings(data, agent, settings));
  }

  chooseAgents(shown: readonly AgentId[]): Promise<boolean> {
    return this.commit((data) => chooseAgents(data, shown));
  }

  isNewFile(path: string): boolean {
    return this.dataState().newFiles?.includes(path) ?? false;
  }

  markNewFile(path: string): Promise<boolean> {
    return this.commit((data) => ({ ...data, newFiles: [...(data.newFiles ?? []), path] }));
  }

  forgetNewFile(path: string): Promise<boolean> {
    return this.commit((data) => ({
      ...data,
      newFiles: data.newFiles?.filter((other) => other !== path),
    }));
  }

  setClaudeUsage(claudeUsage: ClaudeUsage): Promise<boolean> {
    return this.commit((data) => ({ ...data, claudeUsage }));
  }

  setUsageRemaining(usageRemaining: boolean): Promise<boolean> {
    return this.commit((data) => ({ ...data, usageRemaining }));
  }

  setAlerts(changes: Partial<AlertSettings>): Promise<boolean> {
    return this.commit((data) => setAlertSettings(data, changes));
  }

  openAgent(project: string, id: string, cwd: string, agent: TabAgent): Promise<boolean> {
    return this.commit((data) => openTerminalTab(data, project, id, cwd, agent));
  }

  updateAgent(project: string, id: string, changes: Partial<TabAgent>): Promise<boolean> {
    return this.commit((data) => {
      const tab = findTerminal(data.projects, project, id);
      if (!tab || !isAgentTab(tab)) {
        return null;
      }
      const { conversation } = changes;
      const changed = !!conversation && conversation !== tab.conversation;
      return updateAgentTab(data, project, id, changed ? { title: undefined, ...changes } : changes);
    });
  }

  useAgent(project: string, id: string): Promise<boolean> {
    return this.commit((data) => useAgentTab(data, project, id));
  }

  endAgent(project: string, id: string): Promise<boolean> {
    return this.commit((data) => endAgentTab(data, project, id));
  }

  openTerminal(project: string, id: string, cwd: string, label?: string): Promise<boolean> {
    return this.commit((data) => openTerminalTab(data, project, id, cwd, undefined, label));
  }

  setFileFormatted(path: string, formatted: boolean): Promise<boolean> {
    return this.commit((data) => setFileFormatted(data, path, formatted));
  }

  saveQuickCommand(command: QuickCommand): Promise<boolean> {
    return this.commit((data) => saveQuickCommand(data, command));
  }

  duplicateQuickCommand(id: string, newId: string): Promise<boolean> {
    return this.commit((data) => duplicateQuickCommand(data, id, newId));
  }

  deleteQuickCommand(id: string): Promise<boolean> {
    return this.commit((data) => deleteQuickCommand(data, id));
  }

  setLastQuickCommand(lastQuickCommand: string): Promise<boolean> {
    return this.commit((data) => ({ ...data, lastQuickCommand }));
  }

  hasDraftsUnder(project: string, entry: string): boolean {
    return this.draftsState().some((draft) => isDraftUnder(draft, project, entry));
  }

  movePaths(project: string, from: string, to: string, moved: () => void): Promise<boolean> {
    return this.enqueue(async () => {
      const data = movePaths(this.dataState(), project, from, to);
      const occupied = this.draftsState().some(
        (draft) => isDraftUnder(draft, project, to) && !isDraftUnder(draft, project, from),
      );
      if (!data || occupied || !this.canSave) {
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
      this.dataState.set(data);
      moved();
      await deleteDraftFiles([
        ...left,
        ...copies.filter((copy) => !this.hasDraft(copy.project, copy.path)),
      ]);
      return true;
    });
  }

  setTerminalFolder(project: string, id: string, cwd: string): Promise<boolean> {
    return this.commit((data) => setTerminalFolder(data, project, id, cwd));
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

  activateZone(project: string, zone: string): Promise<boolean> {
    return this.commit((data) => activateZone(data, project, zone));
  }

  splitWithTerminal(
    project: string,
    zone: string,
    direction: SplitDirection,
    newZone: string,
    id: string,
  ): Promise<boolean> {
    return this.commit((data) => splitWithTerminal(data, project, zone, direction, newZone, id));
  }

  splitWithTab(
    project: string,
    zone: string,
    direction: SplitDirection,
    newZone: string,
    key: string,
  ): Promise<boolean> {
    return this.commit((data) => splitWithTab(data, project, zone, direction, newZone, key));
  }

  moveTab(project: string, key: string, zone: string, index: number): Promise<boolean> {
    return this.commit((data) => moveTabToZone(data, project, key, zone, index));
  }

  resizeZoneBorder(project: string, path: string, size: number): Promise<boolean> {
    return this.commit((data) => resizeZoneBorder(data, project, path, size));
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
    await Promise.allSettled(this.closingTasks.map((task) => task()));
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
