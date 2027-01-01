import { invoke } from '@tauri-apps/api/core';
import { UnlistenFn, listen } from '@tauri-apps/api/event';

import type { Texts } from '../../../../texts/es/es_index';
import { TrayIcon } from '../../../models';
import { readAppName } from '../../about/app-name';

export const TRAY_UPDATE_CHECK_EVENT = 'update-check-requested';

export async function applyTrayIcon(icon: TrayIcon): Promise<void> {
  await invoke<void>('set_tray_icon', { icon });
}

export async function applyTrayMenu({ show, checkUpdates, quit }: Texts['tray']): Promise<void> {
  const name = await readAppName();
  await invoke<void>('set_tray_menu', { show: show(name), check: checkUpdates, quit: quit(name) });
}

export function onTrayUpdateCheck(requested: () => void): Promise<UnlistenFn> {
  return listen(TRAY_UPDATE_CHECK_EVENT, () => requested());
}
