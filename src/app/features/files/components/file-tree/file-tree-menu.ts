import { MenuItem } from '../../../../shared/context-menu/context-menu';
import { Entry } from './file-tree-drag';

const CREATE_ITEMS: readonly MenuItem[] = [
  { id: 'new-file', label: 'Nuevo archivo', icon: 'file-plus' },
  { id: 'new-folder', label: 'Nueva carpeta', icon: 'folder-plus' },
];

const ENTRY_ITEMS: readonly MenuItem[] = [
  { id: 'copy-path', label: 'Copiar ruta', icon: 'copy', separated: true },
  { id: 'copy-relative', label: 'Copiar ruta relativa', icon: 'copy' },
  { id: 'duplicate', label: 'Duplicar', icon: 'duplicate' },
  { id: 'reveal', label: 'Abrir carpeta contenedora', icon: 'external-link' },
  { id: 'rename', label: 'Renombrar', icon: 'pencil', shortcut: 'F2', separated: true },
  { id: 'delete', label: 'Eliminar', icon: 'trash', danger: true },
];

const OPEN_ITEM: MenuItem = { id: 'open', label: 'Abrir', icon: 'file', separated: true };
const CUT_ITEM: MenuItem = { id: 'cut', label: 'Cortar', icon: 'cut', shortcut: 'Ctrl+X', separated: true };
const PASTE_ITEM: MenuItem = { id: 'paste', label: 'Pegar', icon: 'paste', shortcut: 'Ctrl+V' };

export function buildTreeMenu(entry: Entry | null | undefined, canPaste: boolean): readonly MenuItem[] {
  const paste = { ...PASTE_ITEM, disabled: !canPaste };
  if (!entry) {
    return [...CREATE_ITEMS, { ...paste, separated: true }];
  }
  const open = entry.isFolder ? [] : [OPEN_ITEM];
  return [...CREATE_ITEMS, ...open, CUT_ITEM, paste, ...ENTRY_ITEMS];
}
