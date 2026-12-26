import { sendNotification } from '@tauri-apps/plugin-notification';

import { AgentStatus } from './agent-status';

export type AlertKind = Extract<AgentStatus, 'asking' | 'done'>;

export interface SentAlert {
  kind: AlertKind;
  at: number;
}

const QUIET_MS = 10_000;
const NOTES_HZ = [660, 880];
const NOTE_SECONDS = 0.12;
const VOLUME = 0.2;
const SILENCE = 0.001;
const SYSTEM_SOUND = 'message-new-instant';

export function alertFor(
  previous: AgentStatus | null,
  next: AgentStatus | null,
  seen: boolean,
): AlertKind | null {
  return !seen && next !== previous && (next === 'asking' || next === 'done') ? next : null;
}

export function isRepeatedAlert(last: SentAlert | null, next: SentAlert): boolean {
  return last !== null && last.kind === next.kind && next.at - last.at < QUIET_MS;
}

export function formatAlert(
  agent: string,
  project: string,
  kind: AlertKind,
): { title: string; body: string } {
  return {
    title: `${agent} · ${project}`,
    body: kind === 'asking' ? 'Tiene una pregunta' : 'Ha terminado',
  };
}

export function showSystemNotification(
  alert: { title: string; body: string },
  withSound: boolean,
): void {
  try {
    sendNotification(withSound ? { ...alert, sound: SYSTEM_SOUND } : alert);
  } catch {
    return;
  }
}

let audio: AudioContext | null = null;

export async function playAlertSound(): Promise<boolean> {
  try {
    audio ??= new AudioContext();
    await audio.resume();
    if (audio.state !== 'running') {
      return false;
    }
    const output = audio;
    NOTES_HZ.forEach((frequency, index) => {
      const start = output.currentTime + index * NOTE_SECONDS;
      const note = output.createOscillator();
      const volume = output.createGain();
      note.frequency.value = frequency;
      volume.gain.setValueAtTime(VOLUME, start);
      volume.gain.exponentialRampToValueAtTime(SILENCE, start + NOTE_SECONDS);
      note.connect(volume).connect(output.destination);
      note.start(start);
      note.stop(start + NOTE_SECONDS);
    });
    return true;
  } catch {
    return false;
  }
}
