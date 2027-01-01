import { systemFor } from '../../../data/values/system/system';

const mac = systemFor(navigator.userAgent) === 'macos';

export const tray = {
  show: (name: string) => `Abrir ${name}`,
  checkUpdates: 'Buscar actualizaciones',
  quit: (name: string) => (mac ? `Salir de ${name}` : `Cerrar ${name}`),
};
