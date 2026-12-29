const runInstall = 'ejecuta «npm install»';

const kind = (warning: boolean): string => (warning ? 'Aviso' : 'Error');

export const errors = {
  listLabel: 'Errores del proyecto',
  offTitle: 'Búsqueda apagada',
  offText: 'En este proyecto no se buscan errores.',
  turnOn: 'Volver a encenderla',
  checkHelp: 'Se ejecuta código de esta carpeta.',
  javaCheckHelp: 'Se ejecuta su construcción y puede descargar dependencias.',
  stopAsking: 'Dejar de preguntar',
  stopAskingHelp: 'Vale para todas las carpetas que abras',
  toInstall: 'Te falta por instalar',
  preparingJava: 'Preparando el proyecto de Java…',
  noneAtAll: 'No hay errores',
  noTypeScriptErrors: 'No hay errores de TypeScript',
  noJavaScriptErrors: 'No hay errores de JavaScript',
  nothingToCheck: 'No hay nada que revisar',
  noTypeScriptConfig: 'Este proyecto no tiene configuración de TypeScript',
  noTypeScript: `No hay TypeScript instalado en este proyecto: ${runInstall}`,
  noNode: 'No se encuentra Node',
  requestNotSupported: 'No admitido',
  notInstalledIn: (name: string, folders: readonly string[]) =>
    `No hay ${name} instalado en ${folders.map((folder) => `«${folder}»`).join(', ')}: ${runInstall}.`,
  counts: (errors: number, warnings: number) =>
    [
      errors && `${errors} ${errors === 1 ? 'error' : 'errores'}`,
      warnings && `${warnings} ${warnings === 1 ? 'aviso' : 'avisos'}`,
    ]
      .filter(Boolean)
      .join(' y '),
  kind,
  row: (warning: boolean, file: string, line: number, message: string) =>
    `${kind(warning)}, ${file}, línea ${line}: ${message}`,
  webServerName: 'HTML y estilos',
  inFile: (file: string) => `(en ${file})`,
  serverCrashed: (name: string) =>
    `El servidor de ${name} se ha cerrado dos veces: los errores salen solo al comprobar el proyecto.`,
  serverFailed: (name: string, reason: string) => `El servidor de ${name} no funciona. ${reason}`,
  javaCrashed: 'El servidor de Java se ha cerrado dos veces: pulsa «Actualizar» para volver a intentarlo.',
  javaUnloaded: (detail: string) => `No se ha podido cargar el proyecto de Java: ${detail}`,
  javaSeeBuildFile: 'mira el error en su archivo de construcción.',
  javaBuildInTerminal: 'comprueba que se construye desde una terminal.',
};
