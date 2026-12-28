import { AlertSettings, AlertSoundChoice, AppData, StoredAlertSettings } from '../../models';
import { AlertKind } from '../../terminals/alerts/agent-alerts';
import { isAlertSoundChoice } from '../../terminals/alerts/alert-sounds';

export const ALERT_VOLUME_STEP = 5;

export const DEFAULT_ALERT_SETTINGS: AlertSettings = {
  sound: true,
  volume: 50,
  sameSound: false,
  doneSound: 'classic',
  askingSound: 'classic',
  doneNotification: true,
  askingNotification: true,
};

export function isAlertVolume(value: unknown): value is number {
  return (
    typeof value === 'number' && value >= 0 && value <= 100 && value % ALERT_VOLUME_STEP === 0
  );
}

export function alertSettings(data: AppData): AlertSettings {
  const { notification, ...stored } = data.alerts ?? {};
  const notifies = notification !== false;
  return {
    ...DEFAULT_ALERT_SETTINGS,
    doneNotification: notifies,
    askingNotification: notifies,
    ...stored,
  };
}

export function setAlertSettings(data: AppData, changes: Partial<AlertSettings>): AppData | null {
  const next = { ...alertSettings(data), ...changes };
  if (
    !isAlertVolume(next.volume) ||
    !isAlertSoundChoice(next.doneSound) ||
    !isAlertSoundChoice(next.askingSound)
  ) {
    return null;
  }
  const alerts: StoredAlertSettings = {
    ...(next.sound ? {} : { sound: false }),
    ...(next.volume === DEFAULT_ALERT_SETTINGS.volume ? {} : { volume: next.volume }),
    ...(next.sameSound ? { sameSound: true } : {}),
    ...(next.doneSound === DEFAULT_ALERT_SETTINGS.doneSound ? {} : { doneSound: next.doneSound }),
    ...(next.askingSound === DEFAULT_ALERT_SETTINGS.askingSound
      ? {}
      : { askingSound: next.askingSound }),
    ...(next.doneNotification ? {} : { doneNotification: false }),
    ...(next.askingNotification ? {} : { askingNotification: false }),
  };
  const { alerts: _, ...rest } = data;
  return Object.keys(alerts).length ? { ...rest, alerts } : rest;
}

export function alertSoundFor(settings: AlertSettings, kind: AlertKind): AlertSoundChoice {
  if (!settings.sound) {
    return 'none';
  }
  return settings.sameSound || kind === 'done' ? settings.doneSound : settings.askingSound;
}

export function alertNotifies(settings: AlertSettings, kind: AlertKind): boolean {
  return kind === 'done' ? settings.doneNotification : settings.askingNotification;
}
