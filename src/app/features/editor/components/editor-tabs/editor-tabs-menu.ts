import { MenuItem } from '../../../../shared/context-menu/context-menu';

const SPLIT_ITEMS: readonly MenuItem[] = [
  { id: 'right', label: 'Dividir a la derecha', icon: 'columns' },
  { id: 'down', label: 'Dividir abajo', icon: 'rows' },
];

const MOVE_ITEM: MenuItem = { id: 'next', label: 'Mover a la zona siguiente', icon: 'arrow-right' };
const RENAME_ITEM: MenuItem = { id: 'rename', label: 'Cambiar nombre', icon: 'pencil' };
const PIN_ITEM: MenuItem = { id: 'pin', label: 'Fijar', icon: 'pin' };
const UNPIN_ITEM: MenuItem = { id: 'unpin', label: 'Desfijar', icon: 'pin-off' };

export function tabMenuItems(
  tab: { terminal: boolean; pinned: boolean } | undefined,
  zones: number,
  full: boolean,
): MenuItem[] {
  const own = tab?.terminal ? [RENAME_ITEM, tab.pinned ? UNPIN_ITEM : PIN_ITEM] : [];
  const zoned = [...(zones > 1 ? [MOVE_ITEM] : []), ...(full ? [] : SPLIT_ITEMS)];
  return [
    ...own,
    ...zoned.map((item, index) => (own.length && !index ? { ...item, separated: true } : item)),
  ];
}
