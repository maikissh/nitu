import { systemFor } from '../../../data/values/system/system';
import type { common as base } from '../../es/general/es_common';

const mac = systemFor(navigator.userAgent) === 'macos';

export const common: typeof base = {
  back: 'Back',
  cancel: 'Cancel',
  continue: 'Continue',
  close: 'Close',
  remove: 'Remove',
  agents: 'Agents',
  language: 'Language',
  checking: 'Checking…',
  zoom: 'Zoom',
  submitKeys: mac ? '⌘Enter' : 'Ctrl + Enter',
  cutKeys: mac ? '⌘X' : 'Ctrl + X',
  copyKeys: mac ? '⌘C' : 'Ctrl + C',
  pasteKeys: mac ? '⌘V' : 'Ctrl + V',
  wheelKey: mac ? '⌘' : 'Ctrl',
  window: { minimize: 'Minimize', maximize: 'Maximize', restore: 'Restore' },
  percent: (value: number) => `${value}%`,
  settingNotSaved: 'Couldn’t save the setting.',
  delete: 'Delete',
  undo: 'Undo',
  closeNotice: 'Dismiss notice',
  search: 'Search',
  noResults: 'No results.',
  loading: 'Loading…',
};
