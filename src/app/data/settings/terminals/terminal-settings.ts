import { AppData, TerminalSettings } from '../../models';
import { DEFAULT_FONT_SIZE, isFontSize } from '../appearance/scale/font-sizes';

export const DEFAULT_TERMINAL_FONT = 'JetBrains Mono';

export const DEFAULT_TERMINAL_SETTINGS: TerminalSettings = {
  font: DEFAULT_TERMINAL_FONT,
  fontSize: DEFAULT_FONT_SIZE,
};

export function isFontName(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '';
}

export function terminalSettings(data: AppData): TerminalSettings {
  return { ...DEFAULT_TERMINAL_SETTINGS, ...data.terminal };
}

export function setTerminalSettings(
  data: AppData,
  changes: Partial<TerminalSettings>,
): AppData | null {
  const next = { ...terminalSettings(data), ...changes };
  if (!isFontName(next.font) || !isFontSize(next.fontSize)) {
    return null;
  }
  const stored = {
    ...(next.font === DEFAULT_TERMINAL_FONT ? {} : { font: next.font }),
    ...(next.fontSize === DEFAULT_FONT_SIZE ? {} : { fontSize: next.fontSize }),
  };
  const { terminal: _, ...rest } = data;
  return Object.keys(stored).length ? { ...rest, terminal: stored } : rest;
}
