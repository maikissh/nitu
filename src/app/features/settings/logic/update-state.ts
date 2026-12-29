import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';

import { DataStore } from '../../../data/data-store';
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
  | { kind: 'checkFailed' }
  | { kind: 'updateFailed' };

@Injectable({ providedIn: 'root' })
export class UpdateState {
  private readonly store = inject(DataStore);
  private readonly checkState = signal<UpdateCheck | null>(null);
  private readonly downloadState = signal<UpdateDownload>({ status: 'idle' });
  private readonly checkingState = signal(false);
  private readonly restartingState = signal(false);
  private readonly checkFailed = signal(false);
  private readonly updateFailed = signal(false);
  private readonly dismissedVersion = signal<string | null>(null);
  private timer: ReturnType<typeof setInterval> | undefined;
  private downloadChanges = 0;

  readonly lastCheck = this.checkState.asReadonly();
  readonly restarting = this.restartingState.asReadonly();
  readonly moment = computed<UpdateMoment>(() => {
    const download = this.downloadState();
    const check = this.checkState();
    if (this.updateFailed()) {
      return { kind: 'updateFailed' };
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
    if (this.checkFailed()) {
      return { kind: 'checkFailed' };
    }
    if (download.status === 'failed') {
      return { kind: 'updateFailed' };
    }
    if (check?.status === 'available') {
      const { version, selfUpdate } = check;
      return { kind: 'available', version, selfUpdate };
    }
    return { kind: check?.status ?? 'unchecked' };
  });
  readonly hasOpenTerminals = computed(() =>
    this.store.projects().some((project) => project.tabs.some(isTerminalTab)),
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

  async check(): Promise<void> {
    this.checkingState.set(true);
    this.checkFailed.set(false);
    this.updateFailed.set(false);
    try {
      await this.search();
    } catch {
      this.checkFailed.set(true);
    } finally {
      this.checkingState.set(false);
    }
  }

  async download(): Promise<void> {
    const changes = this.downloadChanges;
    this.updateFailed.set(false);
    try {
      const download = await downloadUpdate();
      if (changes === this.downloadChanges) {
        this.setDownload(download);
      }
    } catch {
      this.updateFailed.set(true);
    }
  }

  async restart(): Promise<void> {
    if (this.restartingState()) {
      return;
    }
    this.restartingState.set(true);
    this.updateFailed.set(false);
    try {
      await this.store.saveBeforeClosing();
      await installUpdate();
    } catch {
      this.updateFailed.set(true);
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
    this.checkFailed.set(false);
    this.checkState.set(check);
  }

  private setDownload(download: UpdateDownload): void {
    this.downloadChanges += 1;
    this.downloadState.set(download);
  }
}
