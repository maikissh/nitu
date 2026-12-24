import { invoke } from '@tauri-apps/api/core';

import { AppData } from '../models';

export type DataFile = { kind: 'missing' } | { kind: 'found'; data: unknown } | { kind: 'damaged' };

export function readDataFile(): Promise<DataFile> {
  return invoke<DataFile>('read_data_file');
}

export function writeDataFile(data: AppData): Promise<void> {
  return invoke<void>('write_data_file', { data });
}

export function setAsideDataFile(): Promise<string> {
  return invoke<string>('set_aside_data_file');
}

export function hasSetAsideData(): Promise<boolean> {
  return invoke<boolean>('has_set_aside_data');
}

export function copyDataFileAside(): Promise<void> {
  return invoke<void>('copy_data_file_aside');
}
