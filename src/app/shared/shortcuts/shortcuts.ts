import { texts } from '../../texts/texts';

export type System = 'linux' | 'windows';

export type ShortcutId = 'find-file' | 'filter-files' | 'show-changes' | 'show-errors' | 'show-issues' | 'find-text' | 'save' | 'new-terminal' | 'close-tab' | 'go-to-tab' | 'go-to-project' | 'send-to-agent' | 'zoom-in' | 'zoom-out' | 'zoom-reset';

export interface Shortcut {
  id: ShortcutId;
  keys: Record<System, readonly string[]>;
}

const NUMBER_KEY = 'number';
const KEPT_IN_TERMINAL: readonly ShortcutId[] = [
  'new-terminal',
  'close-tab',
  'go-to-tab',
  'go-to-project',
  'find-text',
  'zoom-in',
  'zoom-out',
  'zoom-reset',
];
const DIGIT_CODE = /^(?:Digit|Numpad)([1-9])$/;

function sameKeys(...keys: string[]): Record<System, readonly string[]> {
  return { linux: keys, windows: keys };
}

export const SHORTCUTS: readonly Shortcut[] = [
  { id: 'find-file', keys: sameKeys('Ctrl', 'P') },
  { id: 'filter-files', keys: sameKeys('Ctrl', 'F') },
  { id: 'show-changes', keys: sameKeys('Ctrl', 'Shift', 'G') },
  { id: 'show-errors', keys: sameKeys('Ctrl', 'Shift', 'M') },
  { id: 'show-issues', keys: sameKeys('Ctrl', 'Shift', 'Y') },
  { id: 'save', keys: sameKeys('Ctrl', 'S') },
  { id: 'new-terminal', keys: sameKeys('Ctrl', 'T') },
  { id: 'close-tab', keys: sameKeys('Ctrl', 'W') },
  { id: 'send-to-agent', keys: sameKeys('Ctrl', 'L') },
  { id: 'zoom-in', keys: sameKeys('Ctrl', '+') },
  { id: 'zoom-out', keys: sameKeys('Ctrl', '-') },
  { id: 'zoom-reset', keys: sameKeys('Ctrl', '0') },
  {
    id: 'go-to-tab',
    keys: { linux: ['Alt', NUMBER_KEY], windows: ['Ctrl', NUMBER_KEY] },
  },
  {
    id: 'go-to-project',
    keys: { linux: ['Ctrl', NUMBER_KEY], windows: ['Alt', NUMBER_KEY] },
  },
  { id: 'find-text', keys: sameKeys('Ctrl', 'Shift', 'F') },
];

export function systemFor(userAgent: string): System {
  return userAgent.includes('Windows') ? 'windows' : 'linux';
}

export function formatShortcut(shortcut: Shortcut, system: System): string {
  return shortcut.keys[system]
    .map((key) => (key === NUMBER_KEY ? texts().shortcuts.numberKey : key))
    .join(' + ');
}

export interface KeyPress {
  key: string;
  code: string;
  ctrlKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  metaKey: boolean;
}

export interface ShortcutPress {
  id: ShortcutId;
  number: number | null;
}

export function shortcutFor(press: KeyPress, system: System): ShortcutPress | null {
  if (press.metaKey) {
    return null;
  }
  for (const { id, keys } of SHORTCUTS) {
    const modifiers = keys[system].slice(0, -1);
    const main = keys[system].at(-1);
    const anyShift = main === '+' || main === '-';
    if (
      press.ctrlKey !== modifiers.includes('Ctrl') ||
      press.altKey !== modifiers.includes('Alt') ||
      (!anyShift && press.shiftKey !== modifiers.includes('Shift'))
    ) {
      continue;
    }
    if (main === NUMBER_KEY) {
      const digit = DIGIT_CODE.exec(press.code);
      if (digit) {
        return { id, number: Number(digit[1]) };
      }
    } else if (press.key.toUpperCase() === main || (main === '+' && press.key === '=')) {
      return { id, number: null };
    }
  }
  return null;
}

export function isKeptInTerminal(press: KeyPress, system: System): boolean {
  const shortcut = shortcutFor(press, system);
  return !!shortcut && KEPT_IN_TERMINAL.includes(shortcut.id);
}

export function belongsToTerminal(event: KeyboardEvent, system: System): boolean {
  const target = event.target;
  return (
    target instanceof Element &&
    !!target.closest('[data-terminal]') &&
    !isKeptInTerminal(event, system)
  );
}
