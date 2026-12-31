import type { tray as base } from '../../es/general/es_tray';

export const tray: typeof base = {
  show: (name: string) => `Open ${name}`,
  checkUpdates: 'Check for updates',
  quit: (name: string) => `Quit ${name}`,
};
