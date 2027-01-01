import { CustomShortcuts, ShortcutId, System } from '../../../../data/models';
import { ShortcutChanges, mergeShortcutChanges } from '../../../../data/settings/shortcuts/shortcut-settings';
import { shortcutKeyOf } from '../../../../data/values/shortcuts/shortcut-keys';
import { KeyPress, usesAltGr } from '../../../../shared/shortcuts/shortcuts';

const MODIFIER_KEYS: readonly string[] = [
  'Alt',
  'AltGraph',
  'CapsLock',
  'Control',
  'Fn',
  'Hyper',
  'Meta',
  'NumLock',
  'OS',
  'ScrollLock',
  'Shift',
  'Super',
];

export function capturedKeys(
  id: ShortcutId,
  press: KeyPress,
  system: System,
): readonly string[] | null {
  if (MODIFIER_KEYS.includes(press.key)) {
    return null;
  }
  const typed = shortcutKeyOf(press, system);
  const main = id === 'zoom-in' && typed === '=' ? '+' : typed;
  const held = [
    press.ctrlKey && !usesAltGr(press) && 'Ctrl',
    press.altKey && !usesAltGr(press) && 'Alt',
    press.shiftKey && main !== '+' && main !== '-' && 'Shift',
    press.metaKey && 'Cmd',
  ];
  return [...held.filter((modifier) => modifier !== false), main];
}

export function changeShortcut(
  custom: CustomShortcuts,
  pending: ShortcutChanges,
  id: ShortcutId,
  keys: readonly string[] | null,
  system: System,
): ShortcutChanges {
  const next = mergeShortcutChanges(custom, { [id]: keys }, system)[id];
  const { [id]: _, ...others } = pending;
  return String(next) === String(custom[id]) ? others : { ...others, [id]: next ?? null };
}

export function restoreShortcuts(custom: CustomShortcuts): ShortcutChanges {
  return Object.fromEntries(Object.keys(custom).map((id) => [id, null]));
}
