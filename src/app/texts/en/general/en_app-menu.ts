import type { appMenu as base } from '../../es/general/es_app-menu';

export const appMenu: typeof base = {
  about: (name: string) => `About ${name}`,
  settings: 'Settings…',
  hide: (name: string) => `Hide ${name}`,
  quit: (name: string) => `Quit ${name}`,
  edit: 'Edit',
  undo: 'Undo',
  cut: 'Cut',
  copy: 'Copy',
  paste: 'Paste',
  selectAll: 'Select All',
  window: 'Window',
  minimize: 'Minimize',
  zoom: 'Zoom',
};
