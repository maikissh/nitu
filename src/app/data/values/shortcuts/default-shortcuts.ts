import type { Shortcut, System } from '../../models';

export const NUMBER_KEY = 'number';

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
  { id: 'open-settings', keys: sameKeys('Ctrl', ',') },
];
