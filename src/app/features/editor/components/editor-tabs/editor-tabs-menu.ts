import { MenuItem } from '../../../../shared/context-menu/context-menu';
import { texts } from '../../../../texts/texts';

export function tabMenuItems(
  tab: { terminal: boolean; pinned: boolean } | undefined,
  zones: number,
  full: boolean,
): MenuItem[] {
  const { tabs } = texts().editor;
  const split: MenuItem[] = [
    { id: 'right', label: tabs.splitRight, icon: 'columns' },
    { id: 'down', label: tabs.splitDown, icon: 'rows' },
  ];
  const move: MenuItem = { id: 'next', label: tabs.moveNext, icon: 'arrow-right' };
  const rename: MenuItem = { id: 'rename', label: tabs.rename, icon: 'pencil' };
  const pin: MenuItem = tab?.pinned
    ? { id: 'unpin', label: tabs.unpin, icon: 'pin-off' }
    : { id: 'pin', label: tabs.pin, icon: 'pin' };
  const own = tab?.terminal ? [rename, pin] : [];
  const zoned = [...(zones > 1 ? [move] : []), ...(full ? [] : split)];
  return [
    ...own,
    ...zoned.map((item, index) => (own.length && !index ? { ...item, separated: true } : item)),
  ];
}
