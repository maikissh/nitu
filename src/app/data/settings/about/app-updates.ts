import { invoke } from '@tauri-apps/api/core';
import { UnlistenFn, listen } from '@tauri-apps/api/event';

export const UPDATE_DOWNLOAD_EVENT = 'update-download';

export type UpdateCheck =
  | { status: 'upToDate' }
  | { status: 'noReleases' }
  | { status: 'available'; version: string; selfUpdate: boolean };

export type UpdateDownload =
  | { status: 'idle' }
  | { status: 'downloading'; version: string; percent: number | null }
  | { status: 'ready'; version: string }
  | { status: 'failed'; failure: unknown };

export function checkForUpdate(): Promise<UpdateCheck> {
  return invoke<UpdateCheck>('check_for_update');
}

export function downloadUpdate(): Promise<UpdateDownload> {
  return invoke<UpdateDownload>('download_update');
}

export function readUpdateDownload(): Promise<UpdateDownload> {
  return invoke<UpdateDownload>('read_update_download');
}

export function installUpdate(): Promise<void> {
  return invoke<void>('install_update');
}

export function onUpdateDownload(changed: (download: UpdateDownload) => void): Promise<UnlistenFn> {
  return listen<UpdateDownload>(UPDATE_DOWNLOAD_EVENT, ({ payload }) => changed(payload));
}
