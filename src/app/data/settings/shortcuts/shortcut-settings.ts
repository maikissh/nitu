import type { AppData, CustomShortcuts, Shortcut, ShortcutId, System } from '../../models';
import { NUMBER_KEY, SHORTCUTS } from '../../values/shortcuts/default-shortcuts';
import { normalizeKey } from '../../values/shortcuts/shortcut-keys';

export type ShortcutProblem =
  | { kind: 'not-allowed' }
  | { kind: 'needs-modifier' }
  | { kind: 'reserved' }
  | { kind: 'taken'; by: ShortcutId };

export type ShortcutChanges = Partial<Record<ShortcutId, readonly string[] | null>>;

const MODIFIERS: readonly string[] = ['Ctrl', 'Alt', 'Shift', 'Cmd'];
const NUMBERED: readonly ShortcutId[] = ['go-to-tab', 'go-to-project'];
const NUMBERS: readonly string[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
const FUNCTION_KEY = /^F(?:[1-9]|1[0-2])$/;
const NAMED_KEYS: readonly string[] = [
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Backspace',
  'Delete',
  'End',
  'Enter',
  'Home',
  'Insert',
  'PageDown',
  'PageUp',
  'Space',
  'Tab',
];
const FUNCTION_RESERVED: readonly string[] = ['F2', 'F3', 'F8'];
const CONTROL_RESERVED: ReadonlySet<string> = new Set([
  ...['C', 'V', 'X', 'Insert'].flatMap((key) => [`Ctrl ${key}`, `Ctrl Shift ${key}`]),
  'Ctrl Z',
  'Ctrl Y',
  'Ctrl Shift Z',
  'Ctrl A',
  'Ctrl Enter',
  'Ctrl Backspace',
  'Ctrl M',
  'Ctrl B',
  'Ctrl I',
  'Ctrl E',
  ...FUNCTION_RESERVED,
]);
const COMMAND_RESERVED: ReadonlySet<string> = new Set([
  ...['C', 'V', 'X'].flatMap((key) => [`Cmd ${key}`, `Shift Cmd ${key}`]),
  'Cmd Z',
  'Shift Cmd Z',
  'Cmd A',
  'Cmd B',
  'Cmd I',
  'Cmd E',
  'Cmd Enter',
  'Cmd Backspace',
  'Ctrl C',
  'Ctrl V',
  ...FUNCTION_RESERVED,
]);
const RESERVED: Record<System, ReadonlySet<string>> = {
  linux: CONTROL_RESERVED,
  macos: COMMAND_RESERVED,
  windows: CONTROL_RESERVED,
};
const TAKEN_BY_SYSTEM: Record<System, ReadonlySet<string>> = {
  linux: new Set(),
  macos: new Set([
    'Cmd Q',
    'Cmd H',
    'Cmd M',
    'Cmd Tab',
    'Shift Cmd Tab',
    'Cmd Space',
    'Cmd `',
    'Shift Cmd `',
    'Shift Cmd 3',
    'Shift Cmd 4',
    'Shift Cmd 5',
  ]),
  windows: new Set([
    'Alt F4',
    'Alt Shift F4',
    'Alt Space',
    'Alt Shift Space',
    'Alt Tab',
    'Alt Shift Tab',
    'Ctrl Alt Tab',
    'Ctrl Alt Shift Tab',
    'Ctrl Alt Delete',
  ]),
};

export function factoryKeys(id: ShortcutId, system: System): readonly string[] {
  return SHORTCUTS.find((shortcut) => shortcut.id === id)!.keys[system];
}

export function currentShortcuts(custom: CustomShortcuts, system: System): readonly Shortcut[] {
  return SHORTCUTS.map((shortcut) => {
    const keys = custom[shortcut.id];
    return keys ? { id: shortcut.id, keys: { ...shortcut.keys, [system]: keys } } : shortcut;
  });
}

export function normalizeShortcutKeys(id: ShortcutId, keys: readonly string[]): string[] | null {
  const modifiers = keys.slice(0, -1);
  const last = keys.at(-1);
  if (
    last === undefined ||
    new Set(modifiers).size !== modifiers.length ||
    !modifiers.every((modifier) => MODIFIERS.includes(modifier))
  ) {
    return null;
  }
  const main = NUMBERED.includes(id) ? numberKey(last) : singleKey(last);
  return main ? [...MODIFIERS.filter((modifier) => modifiers.includes(modifier)), main] : null;
}

export function validateShortcutKeys(
  custom: CustomShortcuts,
  id: ShortcutId,
  keys: readonly string[],
  system: System,
): ShortcutProblem | null {
  const next = normalizeShortcutKeys(id, keys);
  if (!next) {
    return { kind: 'not-allowed' };
  }
  const problem = isSameKeys(next, factoryKeys(id, system)) ? null : forbiddenKeys(next, system);
  if (problem) {
    return problem;
  }
  const by = currentShortcuts(custom, system).find(
    (other) => other.id !== id && isOverlapping(next, other.keys[system]),
  );
  return by ? { kind: 'taken', by: by.id } : null;
}

export function mergeShortcutChanges(
  custom: CustomShortcuts,
  changes: ShortcutChanges,
  system: System,
): CustomShortcuts {
  return Object.fromEntries(
    SHORTCUTS.flatMap(({ id }) => {
      const change = changes[id];
      const keys = change === undefined ? custom[id] : change;
      if (!keys) {
        return [];
      }
      const next = normalizeShortcutKeys(id, keys) ?? keys;
      return isSameKeys(next, factoryKeys(id, system)) ? [] : [[id, next] as const];
    }),
  );
}

export function setShortcuts(data: AppData, changes: ShortcutChanges, system: System): AppData | null {
  const custom = mergeShortcutChanges(data.shortcuts ?? {}, changes, system);
  const changed = SHORTCUTS.filter(({ id }) => changes[id] !== undefined);
  const valid = changed.every(
    ({ id }) => !validateShortcutKeys(custom, id, changes[id] ?? factoryKeys(id, system), system),
  );
  return valid ? withShortcuts(data, custom) : null;
}

export function resetShortcuts(data: AppData): AppData {
  return withShortcuts(data, {});
}

export function cleanCustomShortcuts(stored: unknown, system: System): CustomShortcuts {
  const entries = typeof stored === 'object' && stored !== null ? (stored as Record<string, unknown>) : {};
  const allowed = SHORTCUTS.flatMap(({ id }) => {
    const keys = entries[id];
    if (!Array.isArray(keys) || !keys.every((key) => typeof key === 'string')) {
      return [];
    }
    const next = normalizeShortcutKeys(id, keys);
    return next && !forbiddenKeys(next, system) ? [[id, next] as const] : [];
  });
  return withoutRepeated(mergeShortcutChanges({}, Object.fromEntries(allowed), system), system);
}

function withoutRepeated(custom: CustomShortcuts, system: System): CustomShortcuts {
  const current = currentShortcuts(custom, system);
  const clashes = (id: ShortcutId) =>
    current.filter(
      (other) => other.id !== id && isOverlapping(custom[id]!, other.keys[system]),
    );
  const repeated = current.filter(({ id }) => custom[id] && clashes(id).length);
  const dropped =
    repeated.find(({ id }) => clashes(id).some((other) => !custom[other.id])) ?? repeated.at(-1);
  if (!dropped) {
    return custom;
  }
  const { [dropped.id]: _, ...kept } = custom;
  return withoutRepeated(kept, system);
}

function withShortcuts(data: AppData, shortcuts: CustomShortcuts): AppData {
  const { shortcuts: _, ...rest } = data;
  return Object.keys(shortcuts).length ? { ...rest, shortcuts } : rest;
}

function numberKey(key: string): string | null {
  return key === NUMBER_KEY || NUMBERS.includes(key) ? NUMBER_KEY : null;
}

function singleKey(key: string): string | null {
  const main = normalizeKey(key);
  const printable = main.length === 1 && main.trim() === main;
  return printable || FUNCTION_KEY.test(main) || NAMED_KEYS.includes(main) ? main : null;
}

function forbiddenKeys(keys: readonly string[], system: System): ShortcutProblem | null {
  const main = keys.at(-1)!;
  const mac = system === 'macos';
  if (!mac && keys.includes('Cmd')) {
    return { kind: 'not-allowed' };
  }
  const held = keys.includes('Ctrl') || keys.includes(mac ? 'Cmd' : 'Alt');
  if (!held && !FUNCTION_KEY.test(main)) {
    return { kind: 'needs-modifier' };
  }
  const reserved =
    (held && main.startsWith('Arrow')) ||
    combinations(keys).some(
      (combination) =>
        RESERVED[system].has(combination) || TAKEN_BY_SYSTEM[system].has(combination),
    );
  return reserved ? { kind: 'reserved' } : null;
}

function isOverlapping(keys: readonly string[], others: readonly string[]): boolean {
  const taken = new Set(combinations(others));
  return combinations(keys).some((combination) => taken.has(combination));
}

function combinations(keys: readonly string[]): string[] {
  const modifiers = keys.slice(0, -1);
  const main = keys.at(-1)!;
  if (main === NUMBER_KEY) {
    return NUMBERS.map((number) => [...modifiers, number].join(' '));
  }
  if (main !== '+' && main !== '-') {
    return [keys.join(' ')];
  }
  const held = modifiers.filter((modifier) => modifier !== 'Shift');
  const mains = main === '+' ? ['+', '='] : ['-'];
  return mains.flatMap((key) => [[...held, key].join(' '), [...held, 'Shift', key].join(' ')]);
}

function isSameKeys(keys: readonly string[], others: readonly string[]): boolean {
  return keys.join(' ') === others.join(' ');
}
