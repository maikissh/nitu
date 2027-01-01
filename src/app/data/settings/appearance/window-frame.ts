import { invoke } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';

export async function applyWindowFrame(system: boolean): Promise<void> {
  await getCurrentWindow().setDecorations(system);
}

export async function isWindowDecorated(): Promise<boolean> {
  return getCurrentWindow().isDecorated();
}

export async function restartApp(): Promise<void> {
  await invoke('restart_app');
}

export async function minimizeWindow(): Promise<void> {
  await getCurrentWindow().minimize();
}

export async function toggleMaximizeWindow(): Promise<void> {
  await getCurrentWindow().toggleMaximize();
}

export async function closeWindow(): Promise<void> {
  await getCurrentWindow().close();
}

export async function followMaximized(changed: (maximized: boolean) => void): Promise<() => void> {
  const window = getCurrentWindow();
  const read = async () => changed(await window.isMaximized());
  const stop = await window.onResized(() => void read());
  await read();
  return stop;
}
