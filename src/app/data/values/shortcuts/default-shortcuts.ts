import type { Shortcut, System } from '../../models';

export const NUMBER_KEY = 'number';

function controlKeys(...keys: string[]): Record<System, readonly string[]> {
  const modifiers = keys.slice(0, -1).filter((key) => key !== 'Ctrl');
  return {
    linux: keys,
    windows: keys,
    macos: [...modifiers, 'Cmd', keys.at(-1)!],
  };
}

export const SHORTCUTS: readonly Shortcut[] = [
  { id: 'find-file', keys: controlKeys('Ctrl', 'P') },
  { id: 'filter-files', keys: controlKeys('Ctrl', 'F') },
  { id: 'show-changes', keys: controlKeys('Ctrl', 'Shift', 'G') },
  { id: 'show-errors', keys: controlKeys('Ctrl', 'Shift', 'M') },
  { id: 'show-issues', keys: controlKeys('Ctrl', 'Shift', 'Y') },
  { id: 'save', keys: controlKeys('Ctrl', 'S') },
  { id: 'new-terminal', keys: controlKeys('Ctrl', 'T') },
  { id: 'close-tab', keys: controlKeys('Ctrl', 'W') },
  { id: 'send-to-agent', keys: controlKeys('Ctrl', 'L') },
  { id: 'zoom-in', keys: controlKeys('Ctrl', '+') },
  { id: 'zoom-out', keys: controlKeys('Ctrl', '-') },
  { id: 'zoom-reset', keys: controlKeys('Ctrl', '0') },
  {
    id: 'go-to-tab',
    keys: {
      linux: ['Alt', NUMBER_KEY],
      windows: ['Ctrl', NUMBER_KEY],
      macos: ['Cmd', NUMBER_KEY],
    },
  },
  {
    id: 'go-to-project',
    keys: {
      linux: ['Ctrl', NUMBER_KEY],
      windows: ['Alt', NUMBER_KEY],
      macos: ['Alt', 'Cmd', NUMBER_KEY],
    },
  },
  { id: 'find-text', keys: controlKeys('Ctrl', 'Shift', 'F') },
  { id: 'open-settings', keys: controlKeys('Ctrl', ',') },
];
