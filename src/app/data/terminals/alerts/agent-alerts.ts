import { sendNotification } from '@tauri-apps/plugin-notification';

import { texts } from '../../../texts/texts';
import { AlertSoundChoice, System } from '../../models';
import { AgentStatus } from '../agents/agent-status';
import { ALERT_SOUNDS } from './alert-sounds';
import { systemFor } from '../../values/system/system';

export type AlertKind = Extract<AgentStatus, 'asking' | 'done'>;

export interface SentAlert {
  kind: AlertKind;
  at: number;
}

const QUIET_MS = 10_000;
const MAX_GAIN = 0.4;
const SILENCE = 0.001;
const SYSTEM_SOUNDS: Record<System, string> = {
  linux: 'message-new-instant',
  windows: 'IM',
  macos: 'Ping',
};

export function alertFor(
  previous: AgentStatus | null,
  next: AgentStatus | null,
  seen: boolean,
): AlertKind | null {
  if (seen || next === previous || next === null || next === 'working') {
    return null;
  }
  return next === 'asking' ? 'asking' : 'done';
}

export function isRepeatedAlert(last: SentAlert | null, next: SentAlert): boolean {
  return last !== null && last.kind === next.kind && next.at - last.at < QUIET_MS;
}

export function formatAlert(
  agent: string,
  project: string,
  kind: AlertKind,
  branch: string | null = null,
): { title: string; body: string } {
  const place = branch === null ? project : texts().settings.alerts.inBranch(project, branch);
  return {
    title: `${agent} · ${place}`,
    body: texts().settings.alerts.cases[kind],
  };
}

export function showSystemNotification(
  alert: { title: string; body: string },
  withSound: boolean,
): void {
  try {
    const sound = SYSTEM_SOUNDS[systemFor(navigator.userAgent)];
    sendNotification(withSound ? { ...alert, sound } : alert);
  } catch {
    return;
  }
}

let audio: AudioContext | null = null;
let playing: GainNode | null = null;

export async function playAlertSound(sound: AlertSoundChoice, volume: number): Promise<boolean> {
  if (sound === 'none' || volume === 0) {
    return true;
  }
  try {
    audio ??= new AudioContext();
    await audio.resume();
    if (audio.state !== 'running') {
      return false;
    }
    const context = audio;
    playing?.disconnect();
    const output = context.createGain();
    output.connect(context.destination);
    playing = output;
    for (const { hz, start, seconds, gain } of ALERT_SOUNDS[sound]) {
      const from = context.currentTime + start;
      const note = context.createOscillator();
      const loudness = context.createGain();
      note.frequency.value = hz;
      loudness.gain.setValueAtTime((volume / 100) * MAX_GAIN * gain, from);
      loudness.gain.exponentialRampToValueAtTime(SILENCE, from + seconds);
      note.connect(loudness).connect(output);
      note.start(from);
      note.stop(from + seconds);
    }
    return true;
  } catch {
    return false;
  }
}
