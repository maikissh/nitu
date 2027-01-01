import type { System } from '../../models';

export function isCommandKeyHeld(
  press: { ctrlKey: boolean; metaKey: boolean },
  system: System,
): boolean {
  return system === 'macos' ? press.metaKey : press.ctrlKey;
}
