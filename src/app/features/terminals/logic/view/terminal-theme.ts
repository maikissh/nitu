import { ITheme } from '@xterm/xterm';

const ANSI_COLORS = ['black', 'red', 'green', 'yellow', 'blue', 'magenta', 'cyan', 'white'] as const;

export function terminalTheme(colorFor: (name: string) => string): ITheme {
  const theme: Record<string, string> = {
    background: colorFor('surface'),
    foreground: colorFor('text'),
    cursor: colorFor('text'),
    cursorAccent: colorFor('surface'),
    selectionBackground: colorFor('terminal-selection'),
  };
  for (const color of ANSI_COLORS) {
    const bright = `bright${color[0].toUpperCase()}${color.slice(1)}`;
    theme[color] = colorFor(`terminal-${color}`);
    theme[bright] = colorFor(`terminal-bright-${color}`);
  }
  return theme;
}
