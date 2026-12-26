import { SHORTCUTS, formatShortcut, systemFor, shortcutFor } from './shortcuts';

describe('systemFor', () => {
  it('recognizes Windows and treats the rest as Linux', () => {
    expect(systemFor('Mozilla/5.0 (Windows NT 10.0; Win64; x64)')).toBe('windows');
    expect(systemFor('Mozilla/5.0 (X11; Linux x86_64)')).toBe('linux');
    expect(systemFor('')).toBe('linux');
  });
});

describe('formatShortcut', () => {
  it('writes the keys of each system', () => {
    expect(SHORTCUTS.map((shortcut) => formatShortcut(shortcut, 'linux'))).toEqual([
      'Ctrl + P',
      'Ctrl + Shift + F',
      'Ctrl + S',
      'Ctrl + W',
      'Alt + número',
      'Ctrl + +',
      'Ctrl + -',
      'Ctrl + 0',
    ]);
    expect(SHORTCUTS.map((shortcut) => formatShortcut(shortcut, 'windows'))).toEqual([
      'Ctrl + P',
      'Ctrl + Shift + F',
      'Ctrl + S',
      'Ctrl + W',
      'Ctrl + número',
      'Ctrl + +',
      'Ctrl + -',
      'Ctrl + 0',
    ]);
  });
});

describe('shortcutFor', () => {
  function press(key: string, code: string, modifiers: string[] = []) {
    return {
      key,
      code,
      ctrlKey: modifiers.includes('ctrl'),
      altKey: modifiers.includes('alt'),
      shiftKey: modifiers.includes('shift'),
      metaKey: modifiers.includes('meta'),
    };
  }

  it('finds closing a tab on both systems', () => {
    for (const system of ['linux', 'windows'] as const) {
      expect(shortcutFor(press('w', 'KeyW', ['ctrl']), system)).toEqual({
        id: 'close-tab',
        number: null,
      });
    }
  });

  it('reads the tab number from the physical key', () => {
    expect(shortcutFor(press('&', 'Digit1', ['alt']), 'linux')).toEqual({
      id: 'go-to-tab',
      number: 1,
    });
    expect(shortcutFor(press('9', 'Digit9', ['ctrl']), 'windows')).toEqual({
      id: 'go-to-tab',
      number: 9,
    });
  });

  it('tells apart shortcuts that differ only in shift', () => {
    expect(shortcutFor(press('F', 'KeyF', ['ctrl', 'shift']), 'linux')?.id).toBe('find-text');
    expect(shortcutFor(press('f', 'KeyF', ['ctrl']), 'linux')).toBeNull();
  });

  it('zooms with the plus, with or without shift, and with the equals sign', () => {
    expect(shortcutFor(press('+', 'BracketRight', ['ctrl']), 'linux')?.id).toBe('zoom-in');
    expect(shortcutFor(press('+', 'Equal', ['ctrl', 'shift']), 'linux')?.id).toBe('zoom-in');
    expect(shortcutFor(press('=', 'Equal', ['ctrl']), 'windows')?.id).toBe('zoom-in');
    expect(shortcutFor(press('-', 'Slash', ['ctrl']), 'linux')?.id).toBe('zoom-out');
    expect(shortcutFor(press('0', 'Digit0', ['ctrl']), 'linux')?.id).toBe('zoom-reset');
  });

  it('ignores extra modifiers, the zero and keys without shortcut', () => {
    expect(shortcutFor(press('w', 'KeyW', ['ctrl', 'shift']), 'linux')).toBeNull();
    expect(shortcutFor(press('1', 'Digit1', ['ctrl', 'alt']), 'windows')).toBeNull();
    expect(shortcutFor(press('0', 'Digit0', ['alt']), 'linux')).toBeNull();
    expect(shortcutFor(press('1', 'Digit1', ['ctrl']), 'linux')).toBeNull();
    expect(shortcutFor(press('w', 'KeyW', ['ctrl', 'meta']), 'linux')).toBeNull();
    expect(shortcutFor(press('w', 'KeyW'), 'linux')).toBeNull();
  });
});
