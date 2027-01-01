import { getCurrentWindow } from '@tauri-apps/api/window';

import { Theme } from '../../../models';

export async function applyWindowTheme(theme: Theme): Promise<void> {
  await getCurrentWindow().setTheme(theme === 'system' ? null : theme);
}
