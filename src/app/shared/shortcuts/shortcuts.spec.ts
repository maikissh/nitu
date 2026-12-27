import {
  SHORTCUTS,
  belongsToTerminal,
  formatShortcut,
  isKeptInTerminal,
  shortcutFor,
  systemFor,
} from './shortcuts';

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
      'Ctrl + F',
      'Ctrl + Shift + G',
      'Ctrl + Shift + M',
      'Ctrl + Shift + Y',
      'Ctrl + S',
      'Ctrl + T',
      'Ctrl + W',
      'Ctrl + L',
      'Ctrl + +',
      'Ctrl + -',
      'Ctrl + 0',
      'Alt + número',
      'Ctrl + número',
      'Ctrl + Shift + F',
    ]);
    expect(SHORTCUTS.map((shortcut) => formatShortcut(shortcut, 'windows'))).toEqual([
      'Ctrl + P',
      'Ctrl + F',
      'Ctrl + Shift + G',
      'Ctrl + Shift + M',
      'Ctrl + Shift + Y',
      'Ctrl + S',
      'Ctrl + T',
      'Ctrl + W',
      'Ctrl + L',
      'Ctrl + +',
      'Ctrl + -',
      'Ctrl + 0',
      'Ctrl + número',
      'Alt + número',
      'Ctrl + Shift + F',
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

  it('goes to a project with the other modifier, also from a terminal', () => {
    expect(shortcutFor(press('2', 'Digit2', ['ctrl']), 'linux')).toEqual({
      id: 'go-to-project',
      number: 2,
    });
    expect(shortcutFor(press('2', 'Digit2', ['alt']), 'windows')?.id).toBe('go-to-project');
    expect(isKeptInTerminal(press('2', 'Digit2', ['ctrl']), 'linux')).toBe(true);
  });

  it('tells apart shortcuts that differ only in shift', () => {
    expect(shortcutFor(press('F', 'KeyF', ['ctrl', 'shift']), 'linux')?.id).toBe('find-text');
    expect(shortcutFor(press('f', 'KeyF', ['ctrl']), 'linux')?.id).toBe('filter-files');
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
    expect(shortcutFor(press('1', 'Digit1', ['ctrl', 'shift']), 'linux')).toBeNull();
    expect(shortcutFor(press('w', 'KeyW', ['ctrl', 'meta']), 'linux')).toBeNull();
    expect(shortcutFor(press('w', 'KeyW'), 'linux')).toBeNull();
  });
});

const key = (key: string, modifiers: string[] = [], code = '') => ({
  key,
  code,
  ctrlKey: modifiers.includes('ctrl'),
  altKey: modifiers.includes('alt'),
  shiftKey: modifiers.includes('shift'),
  metaKey: false,
});

describe('isKeptInTerminal', () => {
  it('keeps the shortcuts of tabs, text search and zoom', () => {
    expect(isKeptInTerminal(key('t', ['ctrl']), 'linux')).toBe(true);
    expect(isKeptInTerminal(key('w', ['ctrl']), 'linux')).toBe(true);
    expect(isKeptInTerminal(key('F', ['ctrl', 'shift']), 'linux')).toBe(true);
    expect(isKeptInTerminal(key('1', ['alt'], 'Digit1'), 'linux')).toBe(true);
    expect(isKeptInTerminal(key('-', ['ctrl']), 'linux')).toBe(true);
  });

  it('leaves the rest to the program of the terminal', () => {
    for (const press of [
      key('p', ['ctrl']),
      key('s', ['ctrl']),
      key('l', ['ctrl']),
      key('f', ['ctrl']),
      key('c', ['ctrl']),
      key('r', ['ctrl']),
    ]) {
      expect(isKeptInTerminal(press, 'linux')).toBe(false);
    }
  });
});

describe('isKeptInTerminal', () => {
  it('leaves showing the changes to the program in the terminal', () => {
    const press = { key: 'G', code: 'KeyG', ctrlKey: true, altKey: false, shiftKey: true, metaKey: false };

    expect(shortcutFor(press, 'linux')?.id).toBe('show-changes');
    expect(isKeptInTerminal(press, 'linux')).toBe(false);
  });

  it('shows the errors with Ctrl + Shift + M, which a terminal keeps for itself', () => {
    const press = { key: 'M', code: 'KeyM', ctrlKey: true, altKey: false, shiftKey: true, metaKey: false };

    expect(shortcutFor(press, 'windows')?.id).toBe('show-errors');
    expect(isKeptInTerminal(press, 'linux')).toBe(false);
  });

  it('shows the issues with Ctrl + Shift + Y, which a terminal keeps for itself', () => {
    const press = { key: 'Y', code: 'KeyY', ctrlKey: true, altKey: false, shiftKey: true, metaKey: false };

    expect(shortcutFor(press, 'linux')?.id).toBe('show-issues');
    expect(isKeptInTerminal(press, 'linux')).toBe(false);
  });
});

describe('belongsToTerminal', () => {
  const pressedOn = (html: string, key_: string) => {
    const host = document.createElement('div');
    host.innerHTML = html;
    const event = new KeyboardEvent('keydown', { key: key_, ctrlKey: true });
    host.querySelector('input')!.dispatchEvent(event);
    return belongsToTerminal(event, 'linux');
  };

  it('is true only for a key of the program, pressed inside a terminal', () => {
    expect(pressedOn('<div data-terminal="t"><input></div>', 'p')).toBe(true);
    expect(pressedOn('<div data-terminal="t"><input></div>', 'w')).toBe(false);
    expect(pressedOn('<div><input></div>', 'p')).toBe(false);
  });
});
