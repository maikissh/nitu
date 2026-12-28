import { invoke } from '@tauri-apps/api/core';

export function readMonospaceFonts(): Promise<string[]> {
  return invoke<string[]>('list_monospace_fonts');
}
