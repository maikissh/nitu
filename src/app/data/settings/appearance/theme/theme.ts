import { AppData, Theme } from '../../../models';

const THEMES: readonly Theme[] = ['dark', 'light', 'system'];

export function isTheme(value: unknown): value is Theme {
  return THEMES.some((theme) => theme === value);
}

export function setTheme(data: AppData, theme: Theme): AppData | null {
  return isTheme(theme) ? { ...data, theme } : null;
}
