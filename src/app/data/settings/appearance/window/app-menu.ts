import { invoke } from '@tauri-apps/api/core';
import { UnlistenFn, listen } from '@tauri-apps/api/event';

import type { Texts } from '../../../../texts/es/es_index';
import { readAppName } from '../../about/app-name';

export const MENU_ABOUT_EVENT = 'about-requested';
export const MENU_SETTINGS_EVENT = 'settings-requested';

export async function applyAppMenu({ about, hide, quit, ...labels }: Texts['appMenu']): Promise<void> {
  const name = await readAppName();
  const texts = { ...labels, about: about(name), hide: hide(name), quit: quit(name) };
  await invoke<void>('set_app_menu', { texts });
}

export function onMenuAbout(requested: () => void): Promise<UnlistenFn> {
  return listen(MENU_ABOUT_EVENT, () => requested());
}

export function onMenuSettings(requested: () => void): Promise<UnlistenFn> {
  return listen(MENU_SETTINGS_EVENT, () => requested());
}
