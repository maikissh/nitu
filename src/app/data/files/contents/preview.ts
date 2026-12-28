import { convertFileSrc, invoke } from '@tauri-apps/api/core';

import { toUrlPath } from '../../values/paths/url-paths';

export async function openPreview(folder: string, path: string): Promise<string> {
  await invoke<void>('allow_preview', { folder });
  return convertFileSrc('', 'preview') + toUrlPath(path);
}
