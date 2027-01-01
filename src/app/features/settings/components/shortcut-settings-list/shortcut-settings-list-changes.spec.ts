import { capturedKeys, changeShortcut, restoreShortcuts } from './shortcut-settings-list-changes';

const press = (key: string, modifiers: Partial<Record<'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey', boolean>> = {}) => ({
  key,
  code: '',
  ctrlKey: false,
  altKey: false,
  shiftKey: false,
  metaKey: false,
  ...modifiers,
});

describe('capturedKeys', () => {
  it('waits while only a modifier is down', () => {
    for (const key of ['Control', 'Shift', 'Alt', 'AltGraph', 'Meta']) {
      expect(capturedKeys('save', press(key, { ctrlKey: true }), 'linux')).toBeNull();
    }
  });

  it('orders the modifiers and reads the key', () => {
    expect(
      capturedKeys('save', press('k', { shiftKey: true, altKey: true, ctrlKey: true }), 'linux'),
    ).toEqual(['Ctrl', 'Alt', 'Shift', 'K']);
    expect(capturedKeys('save', press('k', { metaKey: true }), 'linux')).toEqual(['Cmd', 'K']);
  });

  it('leaves Shift out of the plus and the minus and reads the equals sign as the plus of zoom in', () => {
    expect(capturedKeys('zoom-in', press('+', { ctrlKey: true, shiftKey: true }), 'linux')).toEqual(
      ['Ctrl', '+'],
    );
    expect(capturedKeys('zoom-in', press('=', { ctrlKey: true }), 'linux')).toEqual(['Ctrl', '+']);
    expect(capturedKeys('save', press('=', { altKey: true }), 'linux')).toEqual(['Alt', '=']);
  });
});

describe('changeShortcut', () => {
  it('keeps a change until it matches what is saved again', () => {
    const changed = changeShortcut({}, {}, 'save', ['Ctrl', 'K'], 'linux');

    expect(changed).toEqual({ save: ['Ctrl', 'K'] });
    expect(changeShortcut({}, changed, 'save', ['Ctrl', 'S'], 'linux')).toEqual({});
    expect(changeShortcut({}, changed, 'save', null, 'linux')).toEqual({});
  });

  it('restores a saved change and forgets the pending restore when the saved keys return', () => {
    const custom = { save: ['Ctrl', 'K'] };
    const restored = changeShortcut(custom, {}, 'save', null, 'linux');

    expect(restored).toEqual({ save: null });
    expect(changeShortcut(custom, restored, 'save', ['Ctrl', 'K'], 'linux')).toEqual({});
  });

  it('writes the number of a numbered shortcut as any number', () => {
    expect(changeShortcut({}, {}, 'go-to-tab', ['Ctrl', 'Alt', '3'], 'linux')).toEqual({
      'go-to-tab': ['Ctrl', 'Alt', 'number'],
    });
  });
});

describe('restoreShortcuts', () => {
  it('restores every saved change', () => {
    expect(restoreShortcuts({ save: ['Ctrl', 'K'] })).toEqual({ save: null });
    expect(restoreShortcuts({})).toEqual({});
  });
});
