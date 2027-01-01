import { terminalTheme } from './terminal-theme';

describe('terminalTheme', () => {
  it('takes every color from the theme', () => {
    const theme = terminalTheme((name) => name);

    expect(theme).toMatchObject({
      background: 'surface',
      foreground: 'text',
      selectionBackground: 'terminal-selection',
      red: 'terminal-red',
      brightRed: 'terminal-bright-red',
      brightBlack: 'terminal-bright-black',
    });
    expect(Object.keys(theme)).toHaveLength(21);
  });
});
