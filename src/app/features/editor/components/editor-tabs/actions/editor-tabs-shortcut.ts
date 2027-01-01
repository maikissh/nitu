import { Shortcut } from '../../../../../data/models';
import { System } from '../../../../../data/models';
import { belongsToTerminal, shortcutFor } from '../../../../../shared/shortcuts/shortcuts';

export type TabsShortcut =
  | { kind: 'save' | 'new-terminal' | 'close-tab' }
  | { kind: 'go-to-tab'; number: number };

export function tabsShortcutFor(
  event: KeyboardEvent,
  shortcuts: readonly Shortcut[],
  system: System,
): TabsShortcut | null {
  const press = shortcutFor(event, shortcuts, system);
  if (belongsToTerminal(event, shortcuts, system)) {
    return null;
  }
  if (press?.id === 'save' || press?.id === 'new-terminal' || press?.id === 'close-tab') {
    return { kind: press.id };
  }
  return press?.id === 'go-to-tab' && press.number !== null
    ? { kind: 'go-to-tab', number: press.number }
    : null;
}
