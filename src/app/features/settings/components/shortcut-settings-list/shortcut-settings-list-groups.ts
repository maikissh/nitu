import { ShortcutId } from '../../../../data/models';

export type ShortcutGroupId = 'general' | 'search' | 'panel' | 'tabs' | 'editor' | 'zoom';

export const SHORTCUT_GROUPS: readonly { id: ShortcutGroupId; shortcuts: readonly ShortcutId[] }[] = [
  { id: 'general', shortcuts: ['open-settings', 'go-to-project'] },
  { id: 'search', shortcuts: ['find-file', 'find-text', 'filter-files'] },
  { id: 'tabs', shortcuts: ['new-terminal', 'close-tab', 'go-to-tab'] },
  { id: 'editor', shortcuts: ['save', 'send-to-agent'] },
  { id: 'panel', shortcuts: ['show-changes', 'show-errors', 'show-issues'] },
  { id: 'zoom', shortcuts: ['zoom-in', 'zoom-out', 'zoom-reset'] },
];
