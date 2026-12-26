import { getName } from '@tauri-apps/api/app';

export function readAppName(): Promise<string> {
  return getName();
}
