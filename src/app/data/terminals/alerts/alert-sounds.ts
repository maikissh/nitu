import { AlertSound, AlertSoundChoice } from '../../models';

export interface AlertNote {
  hz: number;
  start: number;
  seconds: number;
  gain: number;
}

const note = (hz: number, start: number, seconds: number, gain = 1): AlertNote => ({
  hz,
  start,
  seconds,
  gain,
});

export const ALERT_SOUNDS: Record<AlertSound, readonly AlertNote[]> = {
  classic: [note(660, 0, 0.12), note(880, 0.12, 0.12)],
  bell: [note(1047, 0, 0.9), note(2094, 0, 0.5, 0.3)],
  drop: [note(1200, 0, 0.07), note(700, 0.07, 0.12)],
  rise: [note(523, 0, 0.12), note(659, 0.1, 0.12), note(784, 0.2, 0.25)],
  soft: [note(440, 0, 0.45, 0.8), note(554, 0.12, 0.5, 0.6)],
};

export const ALERT_SOUND_CHOICES: readonly AlertSoundChoice[] = [
  ...(Object.keys(ALERT_SOUNDS) as AlertSound[]),
  'none',
];

export function isAlertSoundChoice(value: unknown): value is AlertSoundChoice {
  return ALERT_SOUND_CHOICES.includes(value as AlertSoundChoice);
}
