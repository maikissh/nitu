import { treeClipboardAction, treeKeyAction } from './file-tree-keys';
import { TreeRow } from '../rows/file-tree-rows';

const row = (kind: TreeRow['kind'], level: number, expanded = false): TreeRow => ({
  id: `${kind}-${level}`,
  kind,
  name: kind,
  level,
  position: 1,
  siblings: 1,
  expanded,
  ignored: false,
});

describe('treeKeyAction', () => {
  const rows = [row('folder', 1, true), row('file', 2), row('folder', 1), row('message', 1)];
  const action = (index: number, key: string) => treeKeyAction(rows, index, key);

  it('moves up, down and to the ends without leaving the tree', () => {
    expect(action(0, 'ArrowDown')).toEqual({ kind: 'move', index: 1 });
    expect(action(0, 'ArrowUp')).toEqual({ kind: 'move', index: 0 });
    expect(action(3, 'ArrowDown')).toEqual({ kind: 'move', index: 3 });
    expect(action(2, 'Home')).toEqual({ kind: 'move', index: 0 });
    expect(action(0, 'End')).toEqual({ kind: 'move', index: 3 });
  });

  it('expands a closed folder and then goes into it with the right arrow', () => {
    expect(action(2, 'ArrowRight')).toEqual({ kind: 'expand', index: 2 });
    expect(action(0, 'ArrowRight')).toEqual({ kind: 'move', index: 1 });
    expect(action(1, 'ArrowRight')).toBeNull();
  });

  it('collapses a folder, or goes to the parent, with the left arrow', () => {
    expect(action(0, 'ArrowLeft')).toEqual({ kind: 'collapse', index: 0 });
    expect(action(1, 'ArrowLeft')).toEqual({ kind: 'move', index: 0 });
    expect(action(2, 'ArrowLeft')).toBeNull();
  });

  it('opens a file and toggles a folder with Enter', () => {
    expect(action(1, 'Enter')).toEqual({ kind: 'open', index: 1 });
    expect(action(2, 'Enter')).toEqual({ kind: 'expand', index: 2 });
    expect(action(0, ' ')).toEqual({ kind: 'collapse', index: 0 });
    expect(action(3, 'Enter')).toBeNull();
  });

  it('renames a file or a folder with F2', () => {
    expect(action(0, 'F2')).toEqual({ kind: 'rename', index: 0 });
    expect(action(1, 'F2')).toEqual({ kind: 'rename', index: 1 });
    expect(action(3, 'F2')).toBeNull();
  });

  it('leaves other keys and an empty tree alone', () => {
    expect(action(0, 'Tab')).toBeNull();
    expect(treeKeyAction([], 0, 'ArrowDown')).toBeNull();
  });
});

describe('treeClipboardAction', () => {
  const rows = [row('folder', 1), row('file', 2), row('message', 2)];
  const press = (key: string, ctrlKey = true, shiftKey = false) => ({
    key,
    ctrlKey,
    shiftKey,
    altKey: false,
    metaKey: false,
  });

  it('uses Cmd instead of Ctrl on macOS', () => {
    const cmd = { ...press('x', false), metaKey: true };
    expect(treeClipboardAction(rows, 0, cmd, 'macos')).toBe('cut');
    expect(treeClipboardAction(rows, 0, press('x'), 'macos')).toBeNull();
    expect(treeClipboardAction(rows, 0, cmd, 'linux')).toBeNull();
  });

  it('cuts files and folders and pastes with Ctrl', () => {
    expect(treeClipboardAction(rows, 0, press('x'), 'linux')).toBe('cut');
    expect(treeClipboardAction(rows, 1, press('X'), 'linux')).toBe('cut');
    expect(treeClipboardAction(rows, 2, press('x'), 'linux')).toBeNull();
    expect(treeClipboardAction(rows, 2, press('v'), 'linux')).toBe('paste');
  });

  it('cancels with Escape and leaves other keys alone', () => {
    expect(treeClipboardAction(rows, 0, press('Escape', false), 'linux')).toBe('cancel');
    expect(treeClipboardAction(rows, 0, press('x', false), 'linux')).toBeNull();
    expect(treeClipboardAction(rows, 0, press('v', true, true), 'linux')).toBeNull();
    expect(treeClipboardAction([], 0, press('v'), 'linux')).toBeNull();
  });
});
