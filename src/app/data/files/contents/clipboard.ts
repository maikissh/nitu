import { invoke } from '@tauri-apps/api/core';

import { ClipboardContent } from '../../models';

export function readClipboard(): Promise<ClipboardContent> {
  return invoke<ClipboardContent>('read_clipboard');
}
