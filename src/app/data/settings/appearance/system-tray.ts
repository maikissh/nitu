import { invoke } from '@tauri-apps/api/core';

import type { Texts } from '../../../texts/es';
import { TrayIcon } from '../../models';
import { readAppName } from '../about/app-name';

export async function applyTrayIcon(icon: TrayIcon): Promise<void> {
  await invoke<void>('set_tray_icon', { icon });
}

export async function applyTrayMenu({ show, quit }: Texts['tray']): Promise<void> {
  const name = await readAppName();
  await invoke<void>('set_tray_menu', { show: show(name), quit: quit(name) });
}
