import { normalizeKey, shortcutKeyOf } from './shortcut-keys';

describe('normalizeKey', () => {
  it('writes letters in capitals, names the space and keeps the rest', () => {
    expect(normalizeKey('p')).toBe('P');
    expect(normalizeKey('ñ')).toBe('Ñ');
    expect(normalizeKey(' ')).toBe('Space');
    expect(normalizeKey('F5')).toBe('F5');
    expect(normalizeKey('PageUp')).toBe('PageUp');
    expect(normalizeKey('ß')).toBe('ß');
  });
});

describe('shortcutKeyOf', () => {
  it('reads the digits from the physical key, whatever Shift or the keyboard write', () => {
    expect(shortcutKeyOf({ key: '!', code: 'Digit1' })).toBe('1');
    expect(shortcutKeyOf({ key: '/', code: 'Digit7' })).toBe('7');
    expect(shortcutKeyOf({ key: 'à', code: 'Digit0' })).toBe('0');
    expect(shortcutKeyOf({ key: '3', code: 'Numpad3' })).toBe('3');
  });

  it('keeps the plus, the minus and the equals sign typed on a digit key', () => {
    expect(shortcutKeyOf({ key: '+', code: 'Digit1' })).toBe('+');
    expect(shortcutKeyOf({ key: '-', code: 'Digit6' })).toBe('-');
    expect(shortcutKeyOf({ key: '=', code: 'Digit0' })).toBe('=');
  });

  it('takes the written key for the rest', () => {
    expect(shortcutKeyOf({ key: 'w', code: 'KeyW' })).toBe('W');
    expect(shortcutKeyOf({ key: 'F12', code: 'F12' })).toBe('F12');
  });
});
