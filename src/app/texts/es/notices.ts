export const notices = {
  draftFailed:
    'No se han podido conservar los textos sin guardar. Guarda los archivos antes de cerrar Nitu.',
  damaged: (backupPath: string) =>
    `Los datos guardados estaban dañados. Se han apartado en ${backupPath} y se ha empezado de cero.`,
  unreadable: (reason: string) =>
    `No se han podido leer los datos guardados (${reason}). En esta sesión no se guardará nada.`,
  damagedDrafts: (backupPaths: readonly string[]) =>
    `Algunos textos sin guardar estaban dañados. Se han apartado en ${backupPaths.join(', ')}.`,
  unreadableDrafts: (reason: string) =>
    `No se han podido leer los textos sin guardar (${reason}). En esta sesión no se conservarán.`,
};
