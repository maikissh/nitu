import { invoke } from '@tauri-apps/api/core';

export function isWebLink(url: string): boolean {
  return /^https?:\/\/[^\s]+$/i.test(url);
}

export function openWebLink(url: string): Promise<void> {
  return isWebLink(url) ? invoke<void>('open_link', { url }) : Promise.resolve();
}
