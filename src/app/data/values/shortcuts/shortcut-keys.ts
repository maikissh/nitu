const DIGIT_CODE = /^(?:Digit|Numpad)([0-9])$/;
const LAYOUT_SYMBOLS: readonly string[] = ['+', '-', '='];

export function normalizeKey(key: string): string {
  if (key === ' ') {
    return 'Space';
  }
  const upper = key.toUpperCase();
  return key.length === 1 && upper.length === 1 ? upper : key;
}

export function shortcutKeyOf({ key, code }: { key: string; code: string }): string {
  const digit = DIGIT_CODE.exec(code);
  return digit && !LAYOUT_SYMBOLS.includes(key) ? digit[1] : normalizeKey(key);
}
