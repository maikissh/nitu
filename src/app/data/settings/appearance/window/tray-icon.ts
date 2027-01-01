import { AppData, TrayIcon } from '../../../models';

export const DEFAULT_TRAY_ICON: TrayIcon = 'normal';

const TRAY_ICONS: readonly TrayIcon[] = ['normal', 'logo-white', 'logo-green'];

const RENAMED_TRAY_ICONS: Readonly<Record<string, TrayIcon>> = {
  'n-white': 'logo-white',
  'n-black': 'normal',
  'logo-black': 'normal',
};

function isTrayIcon(value: unknown): value is TrayIcon {
  return TRAY_ICONS.some((icon) => icon === value);
}

export function parseTrayIcon(value: unknown): TrayIcon {
  const icon = typeof value === 'string' && Object.hasOwn(RENAMED_TRAY_ICONS, value) ? RENAMED_TRAY_ICONS[value] : value;
  return isTrayIcon(icon) ? icon : DEFAULT_TRAY_ICON;
}

export function trayIconImage(icon: TrayIcon): string {
  return `icons/tray/${icon}.png`;
}

export function setTrayIcon(data: AppData, trayIcon: TrayIcon): AppData | null {
  if (!isTrayIcon(trayIcon)) {
    return null;
  }
  const { trayIcon: _, ...rest } = data;
  return trayIcon === DEFAULT_TRAY_ICON ? rest : { ...rest, trayIcon };
}
