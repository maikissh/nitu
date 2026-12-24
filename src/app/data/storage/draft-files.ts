import { invoke } from '@tauri-apps/api/core';

import { Draft } from '../models';

export interface DraftFiles {
  drafts: Draft[];
  damaged: string[];
}

export function readDraftFiles(): Promise<DraftFiles> {
  return invoke<DraftFiles>('read_drafts');
}

export function writeDraftFile(draft: Draft): Promise<void> {
  return invoke<void>('write_draft', { draft });
}

export function deleteDraftFile(project: string, path: string): Promise<void> {
  return invoke<void>('delete_draft', { project, path });
}
