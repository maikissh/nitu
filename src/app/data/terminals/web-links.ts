import { openUrl } from '@tauri-apps/plugin-opener';

export function isWebLink(url: string): boolean {
  return /^https?:\/\/[^\s]+$/i.test(url);
}

export function openWebLink(url: string): Promise<void> {
  return isWebLink(url) ? openUrl(url) : Promise.resolve();
}
