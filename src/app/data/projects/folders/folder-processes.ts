import { invoke } from '@tauri-apps/api/core';

export function terminalsInFolder(folder: string): Promise<number[]> {
  return invoke<number[]>('terminals_in_folder', { folder });
}

export function closeFolderProcesses(folder: string, ids: readonly number[]): Promise<void> {
  return invoke('close_folder_processes', { folder, ids });
}
