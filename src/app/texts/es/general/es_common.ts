import { systemFor } from '../../../data/values/system/system';

const mac = systemFor(navigator.userAgent) === 'macos';

export const common = {
  back: 'Atrás',
  cancel: 'Cancelar',
  continue: 'Continuar',
  close: 'Cerrar',
  remove: 'Quitar',
  agents: 'Agentes',
  language: 'Idioma',
  checking: 'Comprobando…',
  zoom: 'Zoom',
  submitKeys: mac ? '⌘Enter' : 'Ctrl + Enter',
  cutKeys: mac ? '⌘X' : 'Ctrl + X',
  copyKeys: mac ? '⌘C' : 'Ctrl + C',
  pasteKeys: mac ? '⌘V' : 'Ctrl + V',
  wheelKey: mac ? '⌘' : 'Ctrl',
  window: { minimize: 'Minimizar', maximize: 'Maximizar', restore: 'Restaurar' },
  percent: (value: number) => `${value} %`,
  settingNotSaved: 'No se ha podido guardar el ajuste.',
  delete: 'Eliminar',
  undo: 'Deshacer',
  closeNotice: 'Cerrar el aviso',
  search: 'Buscar',
  noResults: 'Sin resultados.',
  loading: 'Cargando…',
};
