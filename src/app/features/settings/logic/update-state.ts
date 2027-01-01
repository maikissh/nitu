import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';

import { DataStore } from '../../../data/data-store';
import { ProjectsStore } from '../../../data/store/projects-store';
import { isTerminalTab } from '../../../data/projects/workspace/tab-kinds';
import {
  UpdateCheck,
  UpdateDownload,
  checkForUpdate,
  downloadUpdate,
  installUpdate,
  onUpdateDownload,
  readUpdateDownload,
} from '../../../data/settings/about/app-updates';

export const UPDATE_CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000;

export type UpdateMoment =
  | { kind: 'unchecked' }
  | { kind: 'checking' }
  | { kind: 'upToDate' }
  | { kind: 'noReleases' }
  | { kind: 'available'; version: string; selfUpdate: boolean }
  | { kind: 'downloading'; version: string; percent: number | null }
  | { kind: 'ready'; version: string }
  | { kind: 'checkFailed'; error: unknown }
  | { kind: 'updateFailed'; error: unknown };

@Injectable({ providedIn: 'root' })
export class UpdateState {
  private readonly projectsStore = inject(ProjectsStore);
  private readonly store = inject(DataStore);
  private readonly checkState = signal<UpdateCheck | null>(null);
  private readonly downloadState = signal<UpdateDownload>({ status: 'idle' });
  private readonly checkingState = signal(false);
  private readonly restartingState = signal(false);
  private readonly checkFailure = signal<{ error: unknown } | null>(null);
  private readonly updateFailure = signal<{ error: unknown } | null>(null);
  private readonly dismissedVersion = signal<string | null>(null);
  private readonly requestCount = signal(0);
  private readonly openSettings = signal(0);
  private timer: ReturnType<typeof setInterval> | undefined;
  private downloadChanges = 0;

  readonly lastCheck = this.checkState.asReadonly();
  readonly checkRequests = this.requestCount.asReadonly();
  readonly settingsOpen = computed(() => this.openSettings() > 0);
  readonly restarting = this.restartingState.asReadonly();
  readonly moment = computed<UpdateMoment>(() => {
    const download = this.downloadState();
    const check = this.checkState();
    const updateFailure = this.updateFailure();
    if (updateFailure) {
      return { kind: 'updateFailed', error: updateFailure.error };
    }
    if (download.status === 'downloading') {
      const { version, percent } = download;
      return { kind: 'downloading', version, percent };
    }
    if (download.status === 'ready') {
      return { kind: 'ready', version: download.version };
    }
    if (this.checkingState()) {
      return { kind: 'checking' };
    }
    const checkFailure = this.checkFailure();
    if (checkFailure) {
      return { kind: 'checkFailed', error: checkFailure.error };
    }
    if (download.status === 'failed') {
      return { kind: 'updateFailed', error: download.failure };
    }
    if (check?.status === 'available') {
      const { version, selfUpdate } = check;
      return { kind: 'available', version, selfUpdate };
    }
    return { kind: check?.status ?? 'unchecked' };
  });
  readonly hasOpenTerminals = computed(() =>
    this.projectsStore.projects().some((project) => project.tabs.some(isTerminalTab)),
  );
  readonly noticeVersion = computed(() => {
    const check = this.checkState();
    return check?.status === 'available' && check.version !== this.dismissedVersion()
      ? check.version
      : null;
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => clearInterval(this.timer));
    void onUpdateDownload((download) => this.setDownload(download)).catch(() => undefined);
  }

  start(): void {
    if (this.timer === undefined) {
      this.timer = setInterval(() => void this.checkQuietly(), UPDATE_CHECK_INTERVAL_MS);
      void this.checkQuietly();
    }
  }

  requestCheck(): void {
    this.requestCount.update((count) => count + 1);
    void this.check();
  }

  trackSettings(): () => void {
    this.openSettings.update((count) => count + 1);
    return () => this.openSettings.update((count) => count - 1);
  }

  async check(): Promise<void> {
    this.checkingState.set(true);
    this.checkFailure.set(null);
    this.updateFailure.set(null);
    try {
      await this.search();
    } catch (error) {
      this.checkFailure.set({ error });
    } finally {
      this.checkingState.set(false);
    }
  }

  async download(): Promise<void> {
    const changes = this.downloadChanges;
    this.updateFailure.set(null);
    try {
      const download = await downloadUpdate();
      if (changes === this.downloadChanges) {
        this.setDownload(download);
      }
    } catch (error) {
      this.updateFailure.set({ error });
    }
  }

  async restart(): Promise<void> {
    if (this.restartingState()) {
      return;
    }
    this.restartingState.set(true);
    this.updateFailure.set(null);
    try {
      await this.store.saveBeforeClosing();
      await installUpdate();
    } catch (error) {
      this.updateFailure.set({ error });
      this.restartingState.set(false);
    }
  }

  dismissNotice(): void {
    const check = this.checkState();
    if (check?.status === 'available') {
      this.dismissedVersion.set(check.version);
    }
  }

  private async checkQuietly(): Promise<void> {
    await this.search().catch(() => undefined);
  }

  private async search(): Promise<void> {
    const check = await checkForUpdate();
    const changes = this.downloadChanges;
    const download = await readUpdateDownload().catch(() => null);
    if (download && changes === this.downloadChanges) {
      this.setDownload(download);
    }
    this.checkFailure.set(null);
    this.checkState.set(check);
  }

  private setDownload(download: UpdateDownload): void {
    this.downloadChanges += 1;
    this.downloadState.set(download);
  }
}
