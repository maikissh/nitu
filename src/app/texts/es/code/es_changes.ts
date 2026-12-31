export const changes = {
  listLabel: 'Archivos con cambios',
  none: 'No hay cambios desde el último commit',
  noRepository: 'Esta carpeta no es un repositorio de git',
  noGit: 'No se encuentra git',
  kinds: { modified: 'modificado', new: 'nuevo', deleted: 'borrado' },
  renamedTitle: (path: string) => `Antes: ${path}`,
  renamed: (path: string) => `antes ${path}`,
  lineCounts: (added: number, removed: number) =>
    `${added} ${added === 1 ? 'línea añadida' : 'líneas añadidas'}, ${removed} ${removed === 1 ? 'quitada' : 'quitadas'}`,
  openFile: 'Abrir archivo',
  diffMessages: {
    unchanged: 'Sin cambios desde el último commit',
    'not-text': 'No es texto: no se puede enseñar su diff',
    'too-large': 'Demasiado grande para enseñar su diff: pasa de 10 MiB',
  },
  diffOf: (name: string) => `Cambios de ${name}`,
  unfoldHint: 'Intro o clic para desplegar',
  unchangedLines: (count: number) =>
    `${count} ${count === 1 ? 'línea sin cambios' : 'líneas sin cambios'}`,
};
