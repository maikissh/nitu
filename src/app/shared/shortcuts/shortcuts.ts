export type System = 'linux' | 'windows';

export type ShortcutId = 'find-file' | 'find-text' | 'save' | 'close-tab' | 'go-to-tab' | 'zoom-in' | 'zoom-out' | 'zoom-reset';

export interface Shortcut {
  id: ShortcutId;
  label: string;
  keys: Record<System, readonly string[]>;
}

const NUMBER_KEY = 'número';
const DIGIT_CODE = /^(?:Digit|Numpad)([1-9])$/;

function sameKeys(...keys: string[]): Record<System, readonly string[]> {
  return { linux: keys, windows: keys };
}

export const SHORTCUTS: readonly Shortcut[] = [
  { id: 'find-file', label: 'Buscar archivo', keys: sameKeys('Ctrl', 'P') },
  { id: 'find-text', label: 'Buscar texto', keys: sameKeys('Ctrl', 'Shift', 'F') },
  { id: 'save', label: 'Guardar', keys: sameKeys('Ctrl', 'S') },
  { id: 'close-tab', label: 'Cerrar pestaña', keys: sameKeys('Ctrl', 'W') },
  {
    id: 'go-to-tab',
    label: 'Ir a la pestaña 1, 2, 3…',
    keys: { linux: ['Alt', NUMBER_KEY], windows: ['Ctrl', NUMBER_KEY] },
  },
  { id: 'zoom-in', label: 'Acercar', keys: sameKeys('Ctrl', '+') },
  { id: 'zoom-out', label: 'Alejar', keys: sameKeys('Ctrl', '-') },
  { id: 'zoom-reset', label: 'Tamaño normal', keys: sameKeys('Ctrl', '0') },
];

export function systemFor(userAgent: string): System {
  return userAgent.includes('Windows') ? 'windows' : 'linux';
}

export function formatShortcut(shortcut: Shortcut, system: System): string {
  return shortcut.keys[system].join(' + ');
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
