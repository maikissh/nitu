import type { Shortcut, System } from '../../../../../data/models';
import { MenuItem } from '../../../../../shared/context-menu/context-menu';
import { formatShortcutFor } from '../../../../../shared/shortcuts/shortcuts';
import { texts } from '../../../../../texts/texts';

export function editorMenuItems(shortcutsNow: readonly Shortcut[], system: System): MenuItem[] {
  const { common, files, editor, shortcuts } = texts();
  return [
    { id: 'cut', label: files.menu.cut, icon: 'cut', shortcut: common.cutKeys },
    { id: 'copy', label: editor.copy, icon: 'copy', shortcut: common.copyKeys },
    { id: 'paste', label: files.menu.paste, icon: 'paste', shortcut: common.pasteKeys },
    {
      id: 'send',
      label: shortcuts.labels['send-to-agent'],
      icon: 'bot',
      shortcut: formatShortcutFor('send-to-agent', shortcutsNow, system),
      separated: true,
    },
  ];
}
