import { DEFAULT_TERMINAL_FONT } from '../../../../data/settings/terminals/terminal-settings';
import { SelectOption } from '../../../../shared/select/select-navigation';

export function terminalFontOptions(
  chosen: string,
  installed: readonly string[] | null,
): SelectOption[] {
  const option = (font: string) => ({ value: font, label: font });
  const listed = (installed ?? []).filter((font) => font !== DEFAULT_TERMINAL_FONT);
  const missing = chosen !== DEFAULT_TERMINAL_FONT && !listed.includes(chosen);
  return [
    option(DEFAULT_TERMINAL_FONT),
    ...(missing
      ? [{ value: chosen, label: installed ? `${chosen} (No instalada)` : chosen }]
      : []),
    ...listed.map(option),
  ];
}
