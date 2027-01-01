import type { AppData, CustomShortcuts, ShortcutId } from '../../models';
import { SHORTCUTS } from '../../values/shortcuts/default-shortcuts';
import {
  cleanCustomShortcuts,
  currentShortcuts,
  factoryKeys,
  mergeShortcutChanges,
  normalizeShortcutKeys,
  resetShortcuts,
  setShortcuts,
  validateShortcutKeys,
} from './shortcut-settings';

const data = (shortcuts?: CustomShortcuts): AppData => ({
  version: 1,
  theme: 'dark',
  panelWidths: { projects: 200, files: 200 },
  projects: [],
  activeProject: null,
  ...(shortcuts ? { shortcuts } : {}),
});

const problem = (id: ShortcutId, keys: string[], custom: CustomShortcuts = {}) =>
  validateShortcutKeys(custom, id, keys, 'linux');

describe('factoryKeys', () => {
  it('swaps the modifiers of tabs and projects between systems', () => {
    expect(factoryKeys('go-to-tab', 'linux')).toEqual(['Alt', 'number']);
    expect(factoryKeys('go-to-tab', 'windows')).toEqual(['Ctrl', 'number']);
    expect(factoryKeys('go-to-project', 'windows')).toEqual(['Alt', 'number']);
  });
});

describe('currentShortcuts', () => {
  it('lists every shortcut with the chosen keys over the factory ones', () => {
    const current = currentShortcuts({ save: ['Alt', 'S'] }, 'linux');

    expect(current.map(({ id }) => id)).toEqual(SHORTCUTS.map(({ id }) => id));
    expect(current.find(({ id }) => id === 'save')!.keys.linux).toEqual(['Alt', 'S']);
    expect(current.find(({ id }) => id === 'close-tab')!.keys.linux).toEqual(['Ctrl', 'W']);
  });
});

describe('normalizeShortcutKeys', () => {
  it('orders the modifiers and writes the key in one way', () => {
    expect(normalizeShortcutKeys('save', ['Shift', 'Ctrl', 's'])).toEqual(['Ctrl', 'Shift', 'S']);
    expect(normalizeShortcutKeys('save', ['Ctrl', ' '])).toEqual(['Ctrl', 'Space']);
  });

  it('keeps only the modifiers of the number shortcuts', () => {
    expect(normalizeShortcutKeys('go-to-tab', ['Ctrl', 'Shift', '4'])).toEqual(['Ctrl', 'Shift', 'number']);
    expect(normalizeShortcutKeys('go-to-tab', ['Ctrl', 'P'])).toBeNull();
    expect(normalizeShortcutKeys('go-to-tab', ['Ctrl', '0'])).toBeNull();
    expect(normalizeShortcutKeys('save', ['Ctrl', 'number'])).toBeNull();
  });

  it('rejects what is not a combination', () => {
    for (const keys of [[], ['Ctrl'], ['Meta', 'P'], ['Ctrl', 'Ctrl', 'P'], ['Ctrl', 'Escape'], ['Alt', 'Dead']]) {
      expect(normalizeShortcutKeys('save', keys)).toBeNull();
    }
  });
});

describe('validateShortcutKeys', () => {
  it('accepts Ctrl or Alt, with or without Shift, and the function keys', () => {
    for (const keys of [['Ctrl', 'K'], ['Alt', 'Shift', 'K'], ['Ctrl', 'Alt', 'K'], ['F1'], ['F12'], ['Shift', 'F5']]) {
      expect(problem('save', keys)).toBeNull();
    }
  });

  it('asks for Ctrl or Alt', () => {
    for (const keys of [['K'], ['Shift', 'K'], ['Enter']]) {
      expect(problem('save', keys)).toEqual({ kind: 'needs-modifier' });
    }
    expect(problem('go-to-tab', ['Shift', '1'])).toEqual({ kind: 'needs-modifier' });
  });

  it('rejects the reserved keys', () => {
    const reserved = [
      'Ctrl C', 'Ctrl Shift C', 'Ctrl V', 'Ctrl Shift V', 'Ctrl X', 'Ctrl Shift X',
      'Ctrl Z', 'Ctrl Y', 'Ctrl Shift Z', 'Ctrl A', 'Ctrl Enter', 'Ctrl Backspace',
      'Ctrl ArrowLeft', 'Alt ArrowUp', 'Ctrl Shift ArrowDown', 'Ctrl M', 'F2', 'F3', 'F8',
      'Ctrl B', 'Ctrl I', 'Ctrl E',
    ];
    for (const keys of reserved) {
      expect(problem('save', keys.split(' '))).toEqual({ kind: 'reserved' });
    }
  });

  it('reserves on Windows the keys the system keeps, but not on Linux', () => {
    const taken = [
      'Alt F4', 'Alt Shift F4', 'Alt Space', 'Alt Shift Space', 'Alt Tab', 'Alt Shift Tab',
      'Ctrl Alt Tab', 'Ctrl Alt Shift Tab', 'Ctrl Alt Delete',
    ];
    for (const keys of taken) {
      expect(validateShortcutKeys({}, 'save', keys.split(' '), 'windows')).toEqual({ kind: 'reserved' });
      expect(problem('save', keys.split(' '))).toBeNull();
    }
    expect(validateShortcutKeys({}, 'save', ['Ctrl', 'F4'], 'windows')).toBeNull();
  });

  it('says which shortcut already uses the keys', () => {
    expect(problem('save', ['Ctrl', 'w'])).toEqual({ kind: 'taken', by: 'close-tab' });
    expect(problem('close-tab', ['Ctrl', 'K'], { save: ['Ctrl', 'K'] })).toEqual({ kind: 'taken', by: 'save' });
  });

  it('counts the nine combinations of a number shortcut', () => {
    expect(problem('save', ['Alt', '7'])).toEqual({ kind: 'taken', by: 'go-to-tab' });
    expect(problem('go-to-tab', ['Ctrl', '3'])).toEqual({ kind: 'taken', by: 'go-to-project' });
    expect(problem('go-to-tab', ['Ctrl', 'Shift', '3'], { save: ['Ctrl', 'Shift', '5'] })).toEqual({
      kind: 'taken',
      by: 'save',
    });
    expect(validateShortcutKeys({}, 'save', ['Alt', '7'], 'windows')).toEqual({
      kind: 'taken',
      by: 'go-to-project',
    });
  });

  it('treats the zoom keys as the same with Shift or the equals sign', () => {
    expect(problem('save', ['Ctrl', '='])).toEqual({ kind: 'taken', by: 'zoom-in' });
    expect(problem('save', ['Ctrl', 'Shift', '-'])).toEqual({ kind: 'taken', by: 'zoom-out' });
    expect(problem('save', ['Ctrl', '='], { 'zoom-in': ['Alt', 'Z'] })).toBeNull();
  });

  it('accepts the factory keys of a shortcut unless another has them', () => {
    expect(problem('save', ['Ctrl', 'S'], { save: ['F6'] })).toBeNull();
    expect(problem('save', ['Ctrl', 'S'], { save: ['F6'], 'find-file': ['Ctrl', 'S'] })).toEqual({
      kind: 'taken',
      by: 'find-file',
    });
  });
});

describe('mergeShortcutChanges', () => {
  it('keeps only what differs from the factory and does not change the input', () => {
    const custom: CustomShortcuts = { save: ['F6'] };

    expect(mergeShortcutChanges(custom, { save: null, 'close-tab': ['Ctrl', 'w'] }, 'linux')).toEqual({});
    expect(mergeShortcutChanges(custom, { 'close-tab': ['F4'] }, 'linux')).toEqual({
      save: ['F6'],
      'close-tab': ['F4'],
    });
    expect(custom).toEqual({ save: ['F6'] });
  });
});

describe('setShortcuts', () => {
  it('saves a change without touching the input', () => {
    const before = data();

    expect(setShortcuts(before, { save: ['Alt', 's'] }, 'linux')?.shortcuts).toEqual({ save: ['Alt', 'S'] });
    expect(before).toEqual(data());
  });

  it('saves together changes that depend on each other', () => {
    const swapped = setShortcuts(data(), { save: ['Ctrl', 'W'], 'close-tab': ['Ctrl', 'S'] }, 'linux');

    expect(swapped?.shortcuts).toEqual({ save: ['Ctrl', 'W'], 'close-tab': ['Ctrl', 'S'] });
    expect(setShortcuts(swapped!, { save: null, 'close-tab': null }, 'linux')).toEqual(data());
  });

  it('is null when any change is not allowed', () => {
    for (const keys of [['K'], ['Ctrl', 'C'], ['Ctrl', 'W'], ['Ctrl']]) {
      expect(setShortcuts(data(), { 'zoom-in': ['F6'], save: keys }, 'linux')).toBeNull();
    }
    expect(setShortcuts(data(), { save: ['F6'], 'close-tab': ['F6'] }, 'linux')).toBeNull();
  });

  it('does not reset a shortcut whose factory keys another has', () => {
    const before = data({ save: ['F6'], 'find-file': ['Ctrl', 'S'] });

    expect(setShortcuts(before, { save: null }, 'linux')).toBeNull();
  });
});

describe('resetShortcuts', () => {
  it('always goes back to the factory keys', () => {
    expect(resetShortcuts(data({ save: ['Ctrl', 'W'], 'close-tab': ['Ctrl', 'S'] }))).toEqual(data());
    expect(resetShortcuts(data())).toEqual(data());
  });
});

describe('cleanCustomShortcuts', () => {
  const clean = (stored: unknown) => cleanCustomShortcuts(stored, 'linux');

  it('reads nothing from what is not a list of shortcuts', () => {
    for (const stored of [undefined, null, 'keys', 3, []]) {
      expect(clean(stored)).toEqual({});
    }
  });

  it('drops what is not allowed and keeps the rest', () => {
    expect(
      clean({
        unknown: ['F6'],
        save: ['Ctrl', 'C'],
        'close-tab': 'F4',
        'find-file': ['K'],
        'filter-files': ['Ctrl', 4],
        'zoom-in': ['Ctrl', '+'],
        'new-terminal': ['Alt', 't'],
      }),
    ).toEqual({ 'new-terminal': ['Alt', 'T'] });
  });

  it('drops on Windows the keys the system keeps', () => {
    expect(cleanCustomShortcuts({ save: ['Alt', 'F4'] }, 'windows')).toEqual({});
    expect(cleanCustomShortcuts({ save: ['Alt', 'F4'] }, 'linux')).toEqual({ save: ['Alt', 'F4'] });
  });

  it('keeps swapped keys', () => {
    const swapped = { save: ['Ctrl', 'W'], 'close-tab': ['Ctrl', 'S'] };

    expect(clean(swapped)).toEqual(swapped);
  });

  it('drops repeated keys, keeping the factory owner or the first of the list', () => {
    expect(clean({ save: ['Ctrl', 'W'], 'find-file': ['F6'] })).toEqual({ 'find-file': ['F6'] });
    expect(clean({ save: ['F6'], 'close-tab': ['F6'] })).toEqual({ save: ['F6'] });
  });

  it('drops the keys that depended on a dropped entry', () => {
    expect(clean({ save: ['Ctrl', 'C'], 'close-tab': ['Ctrl', 'S'] })).toEqual({});
  });
});

describe('shortcuts with Cmd', () => {
  const problem = (...keys: string[]) => validateShortcutKeys({}, 'save', keys, 'macos')?.kind;

  it('saves them on macOS only', () => {
    expect(validateShortcutKeys({}, 'save', ['Cmd', 'Shift', 'K'], 'macos')).toBeNull();
    expect(cleanCustomShortcuts({ save: ['Cmd', 'Shift', 'K'] }, 'macos')).toEqual({
      save: ['Shift', 'Cmd', 'K'],
    });
    expect(validateShortcutKeys({}, 'save', ['Cmd', 'K'], 'linux')).toEqual({
      kind: 'not-allowed',
    });
    expect(cleanCustomShortcuts({ save: ['Cmd', 'K'] }, 'windows')).toEqual({});
  });

  it('asks for Cmd or Ctrl on macOS', () => {
    expect(problem('Alt', 'K')).toBe('needs-modifier');
    expect(problem('Ctrl', 'K')).toBeUndefined();
  });

  it('keeps the keys of editing and of macOS', () => {
    for (const key of [
      'C',
      'V',
      'X',
      'Z',
      'A',
      'B',
      'I',
      'E',
      'Enter',
      'Backspace',
      'Q',
      'H',
      'M',
    ]) {
      expect(problem('Cmd', key)).toBe('reserved');
    }
    expect(problem('Cmd', 'Tab')).toBe('reserved');
    expect(problem('Cmd', 'Space')).toBe('reserved');
    expect(problem('Cmd', '`')).toBe('reserved');
    expect(problem('Shift', 'Cmd', '4')).toBe('reserved');
    expect(problem('Ctrl', 'ArrowLeft')).toBe('reserved');
    expect(problem('Alt', 'Cmd', 'Escape')).toBe('not-allowed');
    expect(validateShortcutKeys({}, 'go-to-tab', ['Shift', 'Cmd', '1'], 'macos')?.kind).toBe(
      'reserved',
    );
  });
});

describe('default shortcuts', () => {
  it('are neither reserved nor repeated on any system', () => {
    for (const system of ['linux', 'windows', 'macos'] as const) {
      for (const { id, keys } of SHORTCUTS) {
        const other =
          id === 'go-to-tab' ? 'go-to-project' : id.startsWith('go-to') ? 'go-to-tab' : null;
        const borrower = other ?? (id === 'save' ? 'find-file' : 'save');

        expect(validateShortcutKeys({}, id, keys[system], system)).toBeNull();
        expect(validateShortcutKeys({}, borrower, keys[system], system)).toEqual({
          kind: 'taken',
          by: id,
        });
      }
    }
  });
});
