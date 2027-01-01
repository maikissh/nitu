import { SHORTCUTS } from '../../../../../data/values/shortcuts/default-shortcuts';
import { editorMenuItems } from './editor-menu';

describe('editorMenuItems', () => {
  it('shows the keys that send to the agent now', () => {
    const changed = SHORTCUTS.map((shortcut) =>
      shortcut.id === 'send-to-agent'
        ? { ...shortcut, keys: { ...shortcut.keys, linux: ['F9'] } }
        : shortcut,
    );

    expect(editorMenuItems(changed, 'linux').map((item) => item.shortcut)).toEqual([
      'Ctrl + X',
      'Ctrl + C',
      'Ctrl + V',
      'F9',
    ]);
  });
});
