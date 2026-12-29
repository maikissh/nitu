import type { tray as base } from '../es/tray';

export const tray: typeof base = {
  show: (name: string) => `Open ${name}`,
  quit: (name: string) => `Quit ${name}`,
};
