import { ShortcutId, Shortcut, System } from '../../data/models';
import { NUMBER_KEY } from '../../data/values/shortcuts/default-shortcuts';
import { shortcutKeyOf } from '../../data/values/shortcuts/shortcut-keys';
import { texts } from '../../texts/texts';

const KEPT_IN_TERMINAL: readonly ShortcutId[] = [
  'new-terminal',
  'close-tab',
  'go-to-tab',
  'go-to-project',
  'find-text',
  'zoom-in',
  'zoom-out',
  'zoom-reset',
  'open-settings',
];
const DIGIT_CODE = /^(?:Digit|Numpad)([1-9])$/;
const MAC_SYMBOLS: Readonly<Record<string, string>> = {
  Ctrl: '⌃',
  Alt: '⌥',
  Shift: '⇧',
  Cmd: '⌘',
};

let holds = 0;

export function holdShortcuts(): () => void {
  let held = true;
  holds++;
  return () => {
    if (held) {
      held = false;
      holds--;
    }
  };
}

export function formatShortcut(shortcut: Shortcut, system: System): string {
  const { numberKey, keyNames } = texts().shortcuts;
  const names: Readonly<Record<string, string>> =
    system === 'macos' ? { ...keyNames, ...MAC_SYMBOLS } : keyNames;
  return shortcut.keys[system]
    .map((key) => (key === NUMBER_KEY ? numberKey : (names[key] ?? key)))
    .join(system === 'macos' ? '' : ' + ');
}

export function formatShortcutFor(
  id: ShortcutId,
  shortcuts: readonly Shortcut[],
  system: System,
): string {
  return formatShortcut(shortcuts.find((shortcut) => shortcut.id === id)!, system);
}

export interface KeyPress {
  key: string;
  code: string;
  ctrlKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  metaKey: boolean;
  getModifierState?(key: string): boolean;
}

export interface ShortcutPress {
  id: ShortcutId;
  number: number | null;
}

export function shortcutFor(
  press: KeyPress,
  shortcuts: readonly Shortcut[],
  system: System,
): ShortcutPress | null {
  if (holds > 0 || (press.metaKey && system !== 'macos') || usesAltGr(press)) {
    return null;
  }
  for (const { id, keys } of shortcuts) {
    const modifiers = keys[system].slice(0, -1);
    const main = keys[system].at(-1);
    const anyShift = main === '+' || main === '-';
    if (
      press.ctrlKey !== modifiers.includes('Ctrl') ||
      press.altKey !== modifiers.includes('Alt') ||
      press.metaKey !== modifiers.includes('Cmd') ||
      (!anyShift && press.shiftKey !== modifiers.includes('Shift'))
    ) {
      continue;
    }
    if (main === NUMBER_KEY) {
      const digit = DIGIT_CODE.exec(press.code);
      if (digit) {
        return { id, number: Number(digit[1]) };
      }
    } else if (shortcutKeyOf(press, system) === main || (main === '+' && press.key === '=')) {
      return { id, number: null };
    }
  }
  return null;
}

export function usesAltGr(press: KeyPress): boolean {
  return press.getModifierState?.('AltGraph') ?? false;
}

export function isKeptInTerminal(
  press: KeyPress,
  shortcuts: readonly Shortcut[],
  system: System,
): boolean {
  const shortcut = shortcutFor(press, shortcuts, system);
  return !!shortcut && KEPT_IN_TERMINAL.includes(shortcut.id);
}

export function belongsToTerminal(
  event: KeyboardEvent,
  shortcuts: readonly Shortcut[],
  system: System,
): boolean {
  const target = event.target;
  return (
    target instanceof Element &&
    !!target.closest('[data-terminal]') &&
    !isKeptInTerminal(event, shortcuts, system)
  );
}

export function captureKeydown(
  target: Window | HTMLElement,
  listener: (event: KeyboardEvent) => void,
): () => void {
  const onKeydown = (event: Event) => listener(event as KeyboardEvent);
  target.addEventListener('keydown', onKeydown, { capture: true });
  return () => target.removeEventListener('keydown', onKeydown, { capture: true });
}
