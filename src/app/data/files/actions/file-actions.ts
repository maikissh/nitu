import { invoke } from '@tauri-apps/api/core';

export function renameEntry(path: string, name: string): Promise<string> {
  return invoke<string>('rename_entry', { path, name });
}

export function moveEntry(root: string, path: string, folder: string): Promise<string> {
  return invoke<string>('move_entry', { root, path, folder });
}

export interface Duplicated {
  path: string;
  missingLinks: string[];
}

export function duplicateEntry(path: string, copyWord: string): Promise<Duplicated> {
  return invoke<Duplicated>('duplicate_entry', { path, copyWord });
}

export function trashEntry(path: string): Promise<void> {
  return invoke<void>('trash_entry', { path });
}

export function openContainingFolder(path: string): Promise<void> {
  return invoke<void>('open_containing_folder', { path });
}
