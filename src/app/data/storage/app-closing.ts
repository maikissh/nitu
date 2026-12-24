import { getCurrentWindow } from '@tauri-apps/api/window';

export const CLOSE_LIMIT_MS = 3000;

export async function runBeforeClosing(task: () => Promise<unknown>): Promise<void> {
  await getCurrentWindow().onCloseRequested(() => withinLimit(task()));
}

function withinLimit(task: Promise<unknown>): Promise<void> {
  return new Promise((resolve) => {
    const limit = setTimeout(resolve, CLOSE_LIMIT_MS);
    const finish = () => {
      clearTimeout(limit);
      resolve();
    };
    void task.then(finish, finish);
  });
}
