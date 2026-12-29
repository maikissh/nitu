import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';

export const CLOSE_LIMIT_MS = 3000;
export const QUIT_EVENT = 'quit-requested';

export async function runBeforeClosing(task: () => Promise<unknown>): Promise<void> {
  const window = getCurrentWindow();
  let quitting = false;
  await window.onCloseRequested(async (event) => {
    const hides = !quitting && (await hasTray());
    await withinLimit(task());
    if (hides) {
      event.preventDefault();
      await window.hide();
    }
  });
  await listen(QUIT_EVENT, () => {
    quitting = true;
    void window.close();
  });
}

function hasTray(): Promise<boolean> {
  return invoke<boolean>('has_tray').then(
    (found) => found === true,
    () => false,
  );
}

export function withinLimit(task: Promise<unknown>): Promise<void> {
  return new Promise((resolve) => {
    const limit = setTimeout(resolve, CLOSE_LIMIT_MS);
    const finish = () => {
      clearTimeout(limit);
      resolve();
    };
    void task.then(finish, finish);
  });
}
