import { invoke } from '@tauri-apps/api/core';

import { FileContents, FileStamp, SaveResult } from '../../models';

export function readTextFile(path: string): Promise<FileContents> {
  return invoke<FileContents>('read_text_file', { path });
}

export function statFiles(paths: string[]): Promise<FileStamp[]> {
  return invoke<FileStamp[]>('stat_files', { paths });
}

export function saveTextFile(path: string, text: string, expected: string): Promise<SaveResult> {
  return invoke<SaveResult>('save_text_file', { path, text, expected });
}

export function overwriteTextFile(path: string, text: string): Promise<SaveResult> {
  return invoke<SaveResult>('overwrite_text_file', { path, text });
}
