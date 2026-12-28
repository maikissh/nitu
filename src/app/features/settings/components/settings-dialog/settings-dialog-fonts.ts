import { DEFAULT_TERMINAL_FONT } from '../../../../data/settings/terminals/terminal-settings';

export function terminalFontOptions(
  chosen: string,
  installed: readonly string[] | null,
): { font: string; label: string }[] {
  const option = (font: string) => ({ font, label: font });
  const listed = (installed ?? []).filter((font) => font !== DEFAULT_TERMINAL_FONT);
  const missing = chosen !== DEFAULT_TERMINAL_FONT && !listed.includes(chosen);
  return [
    option(DEFAULT_TERMINAL_FONT),
    ...(missing
      ? [{ font: chosen, label: installed ? `${chosen} (No instalada)` : chosen }]
      : []),
    ...listed.map(option),
  ];
}
