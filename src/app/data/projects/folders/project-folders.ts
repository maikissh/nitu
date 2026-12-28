import { invoke } from '@tauri-apps/api/core';
import { open } from '@tauri-apps/plugin-dialog';

import { FolderEntry } from '../../models';

export function listFolder(path: string): Promise<FolderEntry[]> {
  return invoke<FolderEntry[]>('list_folder', { path });
}

export function folderExists(path: string): Promise<boolean> {
  return invoke<boolean>('folder_exists', { path });
}

export function isGitRepository(path: string): Promise<boolean> {
  return invoke<boolean>('is_git_repository', { path });
}

export function gitBranch(path: string): Promise<string | null> {
  return invoke<string | null>('git_branch', { path });
}

export function pickFolder(): Promise<string | null> {
  return open({ directory: true, title: 'Abrir carpeta' });
}
