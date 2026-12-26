import { AlertSetting, AppData } from '../models';

export function setAlertSetting(data: AppData, setting: AlertSetting, enabled: boolean): AppData {
  const alerts = { ...data.alerts, [setting]: enabled };
  if (enabled) {
    delete alerts[setting];
  }
  const { alerts: _, ...rest } = data;
  return Object.keys(alerts).length ? { ...rest, alerts } : rest;
}
