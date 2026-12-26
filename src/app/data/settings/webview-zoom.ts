import { getCurrentWebview } from '@tauri-apps/api/webview';

export async function applyZoom(zoom: number): Promise<void> {
  await getCurrentWebview().setZoom(zoom);
}
