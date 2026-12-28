import { TrayIcon } from '../../models';
import { createInitialData } from '../../storage/initial-data';
import { parseTrayIcon, setTrayIcon, trayIconImage } from './tray-icon';

describe('parseTrayIcon', () => {
  it.each<[unknown, TrayIcon]>([
    ['normal', 'normal'],
    ['logo-white', 'logo-white'],
    ['logo-black', 'logo-black'],
    ['n-white', 'logo-white'],
    ['n-black', 'logo-black'],
    ['blue', 'logo-white'],
    ['toString', 'logo-white'],
    ['', 'logo-white'],
    [undefined, 'logo-white'],
    [1, 'logo-white'],
  ])('reads %s as %s', (stored, icon) => {
    expect(parseTrayIcon(stored)).toBe(icon);
  });
});

describe('setTrayIcon', () => {
  const data = Object.freeze(createInitialData());

  it.each<TrayIcon>(['normal', 'logo-black'])('keeps %s without changing the input', (icon) => {
    expect(setTrayIcon(data, icon)).toEqual({ ...createInitialData(), trayIcon: icon });
    expect(data).toEqual(createInitialData());
  });

  it('removes the field when going back to the white logo', () => {
    const changed = Object.freeze({ ...createInitialData(), trayIcon: 'normal' as const });

    expect(setTrayIcon(changed, 'logo-white')).not.toHaveProperty('trayIcon');
    expect(changed.trayIcon).toBe('normal');
  });

  it('rejects an unknown icon', () => {
    expect(setTrayIcon(data, 'blue' as TrayIcon)).toBeNull();
  });
});

describe('trayIconImage', () => {
  it('shows the icon of the running app for «Normal», and the same others for both', () => {
    expect(trayIconImage('normal', 'Nitu')).toBe('tray/normal.png');
    expect(trayIconImage('normal', 'Nitu Beta')).toBe('tray/normal-beta.png');
    expect(trayIconImage('logo-black', 'Nitu Beta')).toBe('tray/logo-black.png');
  });
});
