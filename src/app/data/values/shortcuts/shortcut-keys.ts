import type { System } from '../../models';

const DIGIT_CODE = /^(?:Digit|Numpad)([0-9])$/;
const LAYOUT_SYMBOLS: readonly string[] = ['+', '-', '='];
const LETTER_CODE = /^Key([A-Z])$/;
const SYMBOL_CODES: Readonly<Record<string, string>> = {
  Backquote: '`',
  Backslash: '\\',
  BracketLeft: '[',
  BracketRight: ']',
  Comma: ',',
  Equal: '=',
  Minus: '-',
  Period: '.',
  Quote: "'",
  Semicolon: ';',
  Slash: '/',
  Space: 'Space',
};

interface TypedKey {
  key: string;
  code: string;
  altKey: boolean;
  metaKey: boolean;
}

export function normalizeKey(key: string): string {
  if (key === ' ') {
    return 'Space';
  }
  const upper = key.toUpperCase();
  return key.length === 1 && upper.length === 1 ? upper : key;
}

export function shortcutKeyOf(press: TypedKey, system: System): string {
  if (system === 'macos' && press.metaKey && press.altKey) {
    return physicalKey(press);
  }
  const digit = DIGIT_CODE.exec(press.code);
  return digit && !LAYOUT_SYMBOLS.includes(press.key) ? digit[1] : normalizeKey(press.key);
}

function physicalKey({ key, code }: TypedKey): string {
  const printed = LETTER_CODE.exec(code) ?? DIGIT_CODE.exec(code);
  return printed?.[1] ?? SYMBOL_CODES[code] ?? normalizeKey(key);
}
