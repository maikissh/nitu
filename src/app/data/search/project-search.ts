import { invoke } from '@tauri-apps/api/core';

import { TextSearch } from '../models';

let lastSearchId = 0;

export function listProjectFiles(root: string): Promise<string[]> {
  return invoke<string[]>('list_project_files', { root });
}

export function searchText(root: string, query: string): Promise<TextSearch> {
  lastSearchId = Math.max(Date.now(), lastSearchId + 1);
  return invoke<TextSearch>('search_text', { root, query, id: lastSearchId });
}
