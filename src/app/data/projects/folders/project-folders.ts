import { invoke } from '@tauri-apps/api/core';
import { open } from '@tauri-apps/plugin-dialog';

import { texts } from '../../../texts/texts';
import { FolderEntry, Theme } from '../../models';
import { applyWindowTheme } from '../../settings/appearance/window/window-theme';

export function listFolder(path: string): Promise<FolderEntry[]> {
  return invoke<FolderEntry[]>('list_folder', { path });
}

export function folderExists(path: string): Promise<boolean> {
  return invoke<boolean>('folder_exists', { path });
}

export function isGitRepository(path: string): Promise<boolean> {
  return invoke<boolean>('is_git_repository', { path });
}

export function createRepository(path: string): Promise<void> {
  return invoke<void>('git_init', { path });
}

export function gitBranch(path: string): Promise<string | null> {
  return invoke<string | null>('git_branch', { path });
}

export async function pickFolder(theme: Theme): Promise<string | null> {
  await applyWindowTheme(theme).catch(() => undefined);
  try {
    return await open({ directory: true, title: texts().projects.openFolder });
  } finally {
    await applyWindowTheme('system').catch(() => undefined);
  }
}
