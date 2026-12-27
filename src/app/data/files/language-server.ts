import { Channel, invoke } from '@tauri-apps/api/core';

export type ServerName = 'typescript' | 'angular' | 'web' | 'java';

export type ServerEvent = { kind: 'message'; message: string } | { kind: 'closed' };

export interface StartedServer {
  id: number;
  options: unknown;
}

export function findLanguageServer(
  server: ServerName,
  project: string,
  file: string,
): Promise<string | null> {
  return invoke<string | null>('find_language_server', { server, project, file });
}

export function startLanguageServer(
  server: ServerName,
  project: string,
  installation: string,
  listen: (event: ServerEvent) => void,
): Promise<StartedServer> {
  const events = new Channel<ServerEvent>();
  events.onmessage = listen;
  return invoke<StartedServer>('start_language_server', { server, project, installation, events });
}

export function sendLanguageServer(id: number, message: string): Promise<void> {
  return invoke('send_language_server', { id, message });
}

export function stopLanguageServer(id: number): Promise<void> {
  return invoke('stop_language_server', { id });
}

export interface JavaModule {
  folder: string;
  buildFile: string;
}

export function syncJavaMirror(project: string): Promise<JavaModule[]> {
  return invoke<JavaModule[]>('sync_java_mirror', { project });
}

export function javaLoadProblem(project: string): Promise<string | null> {
  return invoke<string | null>('java_load_problem', { project });
}

export function removeJavaData(project: string): Promise<void> {
  return invoke('remove_java_data', { project });
}
