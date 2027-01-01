import { TrayIcon } from '../../../models';
import { createInitialData } from '../../../storage/initial-data';
import { parseTrayIcon, setTrayIcon, trayIconImage } from './tray-icon';

describe('parseTrayIcon', () => {
  it.each<[unknown, TrayIcon]>([
    ['normal', 'normal'],
    ['logo-white', 'logo-white'],
    ['logo-green', 'logo-green'],
    ['logo-black', 'normal'],
    ['n-white', 'logo-white'],
    ['n-black', 'normal'],
    ['blue', 'normal'],
    ['toString', 'normal'],
    ['', 'normal'],
    [undefined, 'normal'],
    [1, 'normal'],
  ])('reads %s as %s', (stored, icon) => {
    expect(parseTrayIcon(stored)).toBe(icon);
  });
});

describe('setTrayIcon', () => {
  const data = Object.freeze(createInitialData());

  it.each<TrayIcon>(['logo-white', 'logo-green'])('keeps %s without changing the input', (icon) => {
    expect(setTrayIcon(data, icon)).toEqual({ ...createInitialData(), trayIcon: icon });
    expect(data).toEqual(createInitialData());
  });

  it('removes the field when going back to the normal logo', () => {
    const changed = Object.freeze({ ...createInitialData(), trayIcon: 'normal' as const });

    expect(setTrayIcon(changed, 'normal')).not.toHaveProperty('trayIcon');
    expect(changed.trayIcon).toBe('normal');
  });

  it('rejects an unknown icon', () => {
    expect(setTrayIcon(data, 'blue' as TrayIcon)).toBeNull();
  });
});

describe('trayIconImage', () => {
  it.each<TrayIcon>(['normal', 'logo-white', 'logo-green'])('shows the preview of %s', (icon) => {
    expect(trayIconImage(icon)).toBe(`icons/tray/${icon}.png`);
  });
});
