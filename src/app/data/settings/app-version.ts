import { getVersion } from '@tauri-apps/api/app';

export function readAppVersion(): Promise<string> {
  return getVersion();
}
