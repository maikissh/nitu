import { texts } from '../../../../../texts/texts';
import { MenuItem } from '../../../../../shared/context-menu/context-menu';
import { Entry } from '../drag/file-tree-drag';

export function buildTreeMenu(entry: Entry | null | undefined, canPaste: boolean): readonly MenuItem[] {
  const { common, files, projects } = texts();
  const create: MenuItem[] = [
    { id: 'new-file', label: files.menu.newFile, icon: 'file-plus' },
    { id: 'new-folder', label: files.menu.newFolder, icon: 'folder-plus' },
  ];
  const paste: MenuItem = {
    id: 'paste',
    label: files.menu.paste,
    icon: 'paste',
    shortcut: common.pasteKeys,
    disabled: !canPaste,
  };
  if (!entry) {
    return [...create, { ...paste, separated: true }];
  }
  const open: MenuItem[] = entry.isFolder
    ? []
    : [{ id: 'open', label: projects.open, icon: 'file', separated: true }];
  return [
    ...create,
    ...open,
    { id: 'cut', label: files.menu.cut, icon: 'cut', shortcut: common.cutKeys, separated: true },
    paste,
    { id: 'copy-path', label: files.menu.copyPath, icon: 'copy', separated: true },
    { id: 'copy-relative', label: files.menu.copyRelativePath, icon: 'copy' },
    { id: 'duplicate', label: files.menu.duplicate, icon: 'duplicate' },
    { id: 'reveal', label: files.menu.reveal, icon: 'external-link' },
    { id: 'rename', label: files.menu.rename, icon: 'pencil', shortcut: 'F2', separated: true },
    { id: 'delete', label: common.delete, icon: 'trash', danger: true },
  ];
}
