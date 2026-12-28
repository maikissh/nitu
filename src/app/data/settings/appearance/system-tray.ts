import { invoke } from '@tauri-apps/api/core';

import { TrayIcon } from '../../models';

export async function applyTrayIcon(icon: TrayIcon): Promise<void> {
  await invoke<void>('set_tray_icon', { icon });
}
