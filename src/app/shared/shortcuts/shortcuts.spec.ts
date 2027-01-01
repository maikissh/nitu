import type { CustomShortcuts, Shortcut } from '../../data/models';
import { SHORTCUTS } from '../../data/values/shortcuts/default-shortcuts';
import {
  belongsToTerminal,
  formatShortcut,
  formatShortcutFor,
  holdShortcuts,
  isKeptInTerminal,
  shortcutFor,
} from './shortcuts';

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
      'Ctrl + ,',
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
      'Ctrl + ,',
    ]);
  });

  it('names the keys that are not a character', () => {
    const format = (...keys: string[]) =>
      formatShortcut({ id: 'save', keys: { linux: keys, windows: keys, macos: keys } }, 'linux');

    expect(format('Ctrl', 'Space')).toBe('Ctrl + Espacio');
    expect(format('Alt', 'Delete')).toBe('Alt + Supr');
    expect(format('Ctrl', 'PageUp')).toBe('Ctrl + Re Pág');
    expect(format('Ctrl', 'Shift', 'ArrowUp')).toBe('Ctrl + Shift + ↑');
    expect(format('F5')).toBe('F5');
  });
});

describe('Cmd on macOS', () => {
  it('writes the default keys, with Cmd in place of Ctrl', () => {
    expect(SHORTCUTS.map((shortcut) => formatShortcut(shortcut, 'macos'))).toEqual([
      '⌘P',
      '⌘F',
      '⇧⌘G',
      '⇧⌘M',
      '⇧⌘Y',
      '⌘S',
      '⌘T',
      '⌘W',
      '⌘L',
      '⌘+',
      '⌘-',
      '⌘0',
      '⌘número',
      '⌥⌘número',
      '⇧⌘F',
      '⌘,',
    ]);
  });

  const shortcuts: readonly Shortcut[] = [
    {
      id: 'save',
      keys: { linux: ['Cmd', 'S'], windows: ['Cmd', 'S'], macos: ['Cmd', 'S'] },
    },
    {
      id: 'send-to-agent',
      keys: { linux: [], windows: [], macos: ['Alt', 'Cmd', 'L'] },
    },
  ];
  const press = (key: string, code: string, altKey = false) => ({
    key,
    code,
    ctrlKey: false,
    altKey,
    shiftKey: false,
    metaKey: true,
  });

  it('writes the symbols without separators', () => {
    const keys = ['Ctrl', 'Alt', 'Shift', 'Cmd', 'Space'];
    const shortcut: Shortcut = {
      id: 'save',
      keys: { linux: keys, windows: keys, macos: keys },
    };

    expect(formatShortcut(shortcut, 'macos')).toBe('⌃⌥⇧⌘Espacio');
  });

  it('matches Cmd, by the physical key when Alt changes the letter', () => {
    expect(shortcutFor(press('s', 'KeyS'), shortcuts, 'macos')?.id).toBe('save');
    expect(shortcutFor(press('¬', 'KeyL', true), shortcuts, 'macos')?.id).toBe('send-to-agent');
  });

  it('ignores Cmd on the other systems', () => {
    expect(shortcutFor(press('s', 'KeyS'), shortcuts, 'linux')).toBeNull();
    expect(shortcutFor(press('s', 'KeyS'), shortcuts, 'windows')).toBeNull();
  });
});

describe('formatShortcutFor', () => {
  it('writes the keys that the shortcut has now', () => {
    const changed = SHORTCUTS.map((shortcut) =>
      shortcut.id === 'send-to-agent'
        ? { ...shortcut, keys: { ...shortcut.keys, linux: ['Alt', 'E'] } }
        : shortcut,
    );

    expect(formatShortcutFor('send-to-agent', changed, 'linux')).toBe('Alt + E');
    expect(formatShortcutFor('send-to-agent', changed, 'windows')).toBe('Ctrl + L');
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
      expect(shortcutFor(press('w', 'KeyW', ['ctrl']), SHORTCUTS, system)).toEqual({
        id: 'close-tab',
        number: null,
      });
    }
  });

  it('reads the tab number from the physical key', () => {
    expect(shortcutFor(press('&', 'Digit1', ['alt']), SHORTCUTS, 'linux')).toEqual({
      id: 'go-to-tab',
      number: 1,
    });
    expect(shortcutFor(press('9', 'Digit9', ['ctrl']), SHORTCUTS, 'windows')).toEqual({
      id: 'go-to-tab',
      number: 9,
    });
  });

  it('goes to a project with the other modifier, also from a terminal', () => {
    expect(shortcutFor(press('2', 'Digit2', ['ctrl']), SHORTCUTS, 'linux')).toEqual({
      id: 'go-to-project',
      number: 2,
    });
    expect(shortcutFor(press('2', 'Digit2', ['alt']), SHORTCUTS, 'windows')?.id).toBe('go-to-project');
    expect(isKeptInTerminal(press('2', 'Digit2', ['ctrl']), SHORTCUTS, 'linux')).toBe(true);
  });

  it('tells apart shortcuts that differ only in shift', () => {
    expect(shortcutFor(press('F', 'KeyF', ['ctrl', 'shift']), SHORTCUTS, 'linux')?.id).toBe('find-text');
    expect(shortcutFor(press('f', 'KeyF', ['ctrl']), SHORTCUTS, 'linux')?.id).toBe('filter-files');
  });

  it('zooms with the plus, with or without shift, and with the equals sign', () => {
    expect(shortcutFor(press('+', 'BracketRight', ['ctrl']), SHORTCUTS, 'linux')?.id).toBe('zoom-in');
    expect(shortcutFor(press('+', 'Equal', ['ctrl', 'shift']), SHORTCUTS, 'linux')?.id).toBe('zoom-in');
    expect(shortcutFor(press('=', 'Equal', ['ctrl']), SHORTCUTS, 'windows')?.id).toBe('zoom-in');
    expect(shortcutFor(press('-', 'Slash', ['ctrl']), SHORTCUTS, 'linux')?.id).toBe('zoom-out');
    expect(shortcutFor(press('0', 'Digit0', ['ctrl']), SHORTCUTS, 'linux')?.id).toBe('zoom-reset');
  });

  it('ignores extra modifiers, the zero and keys without shortcut', () => {
    expect(shortcutFor(press('w', 'KeyW', ['ctrl', 'shift']), SHORTCUTS, 'linux')).toBeNull();
    expect(shortcutFor(press('1', 'Digit1', ['ctrl', 'alt']), SHORTCUTS, 'windows')).toBeNull();
    expect(shortcutFor(press('0', 'Digit0', ['alt']), SHORTCUTS, 'linux')).toBeNull();
    expect(shortcutFor(press('1', 'Digit1', ['ctrl', 'shift']), SHORTCUTS, 'linux')).toBeNull();
    expect(shortcutFor(press('w', 'KeyW', ['ctrl', 'meta']), SHORTCUTS, 'linux')).toBeNull();
    expect(shortcutFor(press('w', 'KeyW'), SHORTCUTS, 'linux')).toBeNull();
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
  it('keeps the shortcuts of tabs, text search, settings and zoom', () => {
    expect(isKeptInTerminal(key(',', ['ctrl']), SHORTCUTS, 'linux')).toBe(true);
    expect(isKeptInTerminal(key('t', ['ctrl']), SHORTCUTS, 'linux')).toBe(true);
    expect(isKeptInTerminal(key('w', ['ctrl']), SHORTCUTS, 'linux')).toBe(true);
    expect(isKeptInTerminal(key('F', ['ctrl', 'shift']), SHORTCUTS, 'linux')).toBe(true);
    expect(isKeptInTerminal(key('1', ['alt'], 'Digit1'), SHORTCUTS, 'linux')).toBe(true);
    expect(isKeptInTerminal(key('-', ['ctrl']), SHORTCUTS, 'linux')).toBe(true);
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
      expect(isKeptInTerminal(press, SHORTCUTS, 'linux')).toBe(false);
    }
  });
});

describe('isKeptInTerminal', () => {
  it('leaves showing the changes to the program in the terminal', () => {
    const press = { key: 'G', code: 'KeyG', ctrlKey: true, altKey: false, shiftKey: true, metaKey: false };

    expect(shortcutFor(press, SHORTCUTS, 'linux')?.id).toBe('show-changes');
    expect(isKeptInTerminal(press, SHORTCUTS, 'linux')).toBe(false);
  });

  it('shows the errors with Ctrl + Shift + M, which a terminal keeps for itself', () => {
    const press = { key: 'M', code: 'KeyM', ctrlKey: true, altKey: false, shiftKey: true, metaKey: false };

    expect(shortcutFor(press, SHORTCUTS, 'windows')?.id).toBe('show-errors');
    expect(isKeptInTerminal(press, SHORTCUTS, 'linux')).toBe(false);
  });

  it('shows the issues with Ctrl + Shift + Y, which a terminal keeps for itself', () => {
    const press = { key: 'Y', code: 'KeyY', ctrlKey: true, altKey: false, shiftKey: true, metaKey: false };

    expect(shortcutFor(press, SHORTCUTS, 'linux')?.id).toBe('show-issues');
    expect(isKeptInTerminal(press, SHORTCUTS, 'linux')).toBe(false);
  });
});

describe('belongsToTerminal', () => {
  const pressedOn = (html: string, key_: string) => {
    const host = document.createElement('div');
    host.innerHTML = html;
    const event = new KeyboardEvent('keydown', { key: key_, ctrlKey: true });
    host.querySelector('input')!.dispatchEvent(event);
    return belongsToTerminal(event, SHORTCUTS, 'linux');
  };

  it('is true only for a key of the program, pressed inside a terminal', () => {
    expect(pressedOn('<div data-terminal="t"><input></div>', 'p')).toBe(true);
    expect(pressedOn('<div data-terminal="t"><input></div>', 'w')).toBe(false);
    expect(pressedOn('<div><input></div>', 'p')).toBe(false);
  });
});

describe('shortcutFor with changed keys', () => {
  const press = (key: string, code: string, modifiers: string[] = []) => ({
    key,
    code,
    ctrlKey: modifiers.includes('ctrl'),
    altKey: modifiers.includes('alt'),
    shiftKey: modifiers.includes('shift'),
    metaKey: false,
  });
  const custom: CustomShortcuts = {
    save: ['F5'],
    'new-terminal': ['F12'],
    'close-tab': ['Ctrl', 'Shift', '7'],
    'find-file': ['Alt', 'Ñ'],
    'filter-files': ['Ctrl', '.'],
    'send-to-agent': ['Alt', 'Shift', '?'],
    'zoom-in': ['Alt', 'Z'],
    'zoom-reset': ['Shift', 'F1'],
    'go-to-tab': ['Ctrl', 'Shift', 'number'],
    'find-text': ['Ctrl', 'W'],
  };
  const changed = SHORTCUTS.map(({ id, keys }) => ({
    id,
    keys: { ...keys, linux: custom[id] ?? keys.linux },
  }));
  const found = (key: string, code: string, modifiers: string[] = []) =>
    shortcutFor(press(key, code, modifiers), changed, 'linux');

  it('reads the function keys, alone or with modifiers', () => {
    expect(found('F5', 'F5')?.id).toBe('save');
    expect(found('F12', 'F12')?.id).toBe('new-terminal');
    expect(found('F1', 'F1', ['shift'])?.id).toBe('zoom-reset');
    expect(found('F1', 'F1')).toBeNull();
    expect(found('F5', 'F5', ['ctrl'])).toBeNull();
  });

  it('reads symbols and numbers typed with Shift on any keyboard', () => {
    expect(found('/', 'Digit7', ['ctrl', 'shift'])?.id).toBe('close-tab');
    expect(found('&', 'Digit7', ['ctrl', 'shift'])?.id).toBe('close-tab');
    expect(found('ñ', 'Semicolon', ['alt'])?.id).toBe('find-file');
    expect(found('.', 'Period', ['ctrl'])?.id).toBe('filter-files');
    expect(found('?', 'Slash', ['alt', 'shift'])?.id).toBe('send-to-agent');
    expect(found('!', 'Digit1', ['ctrl', 'shift'])).toEqual({ id: 'go-to-tab', number: 1 });
  });

  it('forgets the factory keys, which another shortcut can take', () => {
    expect(found('s', 'KeyS', ['ctrl'])).toBeNull();
    expect(found('+', 'BracketRight', ['ctrl'])).toBeNull();
    expect(found('=', 'Equal', ['ctrl'])).toBeNull();
    expect(found('w', 'KeyW', ['ctrl'])?.id).toBe('find-text');
  });

  it('keeps in the terminal the same shortcuts, whatever their keys', () => {
    const kept = (key: string, modifiers: string[] = []) =>
      isKeptInTerminal(press(key, key, modifiers), changed, 'linux');

    expect(kept('F12')).toBe(true);
    expect(kept('F5')).toBe(false);
    expect(kept('t', ['ctrl'])).toBe(false);
    expect(kept('w', ['ctrl'])).toBe(true);
  });
});

describe('holdShortcuts', () => {
  const save = { key: 's', code: 'KeyS', ctrlKey: true, altKey: false, shiftKey: false, metaKey: false };

  it('silences every shortcut until every hold is released, once each', () => {
    const first = holdShortcuts();
    const second = holdShortcuts();
    first();
    first();

    expect(shortcutFor(save, SHORTCUTS, 'linux')).toBeNull();
    second();
    expect(shortcutFor(save, SHORTCUTS, 'linux')?.id).toBe('save');
  });
});

describe('AltGr', () => {
  const press = { key: '2', code: 'Digit2', ctrlKey: true, altKey: true, shiftKey: false, metaKey: false };
  const shortcuts: readonly Shortcut[] = [
    {
      id: 'save',
      keys: {
        linux: ['Ctrl', 'Alt', '2'],
        windows: ['Ctrl', 'Alt', '2'],
        macos: ['Ctrl', 'Alt', '2'],
      },
    },
  ];

  it('does not run a Ctrl + Alt shortcut while typing with AltGr', () => {
    const typed = { ...press, getModifierState: (key: string) => key === 'AltGraph' };

    expect(shortcutFor(typed, shortcuts, 'windows')).toBeNull();
    expect(shortcutFor(press, shortcuts, 'windows')?.id).toBe('save');
  });
});
