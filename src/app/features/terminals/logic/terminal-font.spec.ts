import { terminalFontFamily } from './terminal-font';

describe('terminalFontFamily', () => {
  const fallback = "'JetBrains Mono', monospace";

  it('puts the chosen font, quoted, before the one of the app', () => {
    expect(terminalFontFamily('DejaVu Sans Mono', fallback)).toBe(
      `"DejaVu Sans Mono", 'JetBrains Mono', monospace`,
    );
  });

  it('escapes what would break the quotes', () => {
    expect(terminalFontFamily('a"b\\c\nd', 'monospace')).toBe('"a\\"b\\\\c d", monospace');
  });
});
