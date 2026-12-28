import { AppData, TrayIcon } from '../../models';

export const DEFAULT_TRAY_ICON: TrayIcon = 'logo-white';

const TRAY_ICONS: readonly TrayIcon[] = ['normal', 'logo-white', 'logo-black'];

const RENAMED_TRAY_ICONS: Readonly<Record<string, TrayIcon>> = {
  'n-white': 'logo-white',
  'n-black': 'logo-black',
};

function isTrayIcon(value: unknown): value is TrayIcon {
  return TRAY_ICONS.some((icon) => icon === value);
}

export function parseTrayIcon(value: unknown): TrayIcon {
  const icon = typeof value === 'string' && Object.hasOwn(RENAMED_TRAY_ICONS, value) ? RENAMED_TRAY_ICONS[value] : value;
  return isTrayIcon(icon) ? icon : DEFAULT_TRAY_ICON;
}

export function trayIconImage(icon: TrayIcon, appName: string): string {
  const variant = icon === 'normal' && appName.endsWith('Beta') ? '-beta' : '';
  return `tray/${icon}${variant}.png`;
}

export function setTrayIcon(data: AppData, trayIcon: TrayIcon): AppData | null {
  if (!isTrayIcon(trayIcon)) {
    return null;
  }
  const { trayIcon: _, ...rest } = data;
  return trayIcon === DEFAULT_TRAY_ICON ? rest : { ...rest, trayIcon };
}
