import { Channel, invoke } from '@tauri-apps/api/core';

export type ServerEvent = { kind: 'message'; message: string } | { kind: 'closed' };

export interface StartedServer {
  id: number;
  options: unknown;
}

export function findLanguageServer(project: string, file: string): Promise<string | null> {
  return invoke<string | null>('find_language_server', { project, file });
}

export function startLanguageServer(
  project: string,
  installation: string,
  listen: (event: ServerEvent) => void,
): Promise<StartedServer> {
  const events = new Channel<ServerEvent>();
  events.onmessage = listen;
  return invoke<StartedServer>('start_language_server', { project, installation, events });
}

export function sendLanguageServer(id: number, message: string): Promise<void> {
  return invoke('send_language_server', { id, message });
}

export function stopLanguageServer(id: number): Promise<void> {
  return invoke('stop_language_server', { id });
}
