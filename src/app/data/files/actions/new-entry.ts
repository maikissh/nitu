import { invoke } from '@tauri-apps/api/core';

export function createEntry(folder: string, name: string, isFolder: boolean): Promise<string> {
  return invoke<string>('create_entry', { folder, name, isFolder });
}
