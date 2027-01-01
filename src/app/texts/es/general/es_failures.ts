import { systemFor } from '../../../data/values/system/system';

const mac = systemFor(navigator.userAgent) === 'macos';
const onWindows = () => systemFor(navigator.userAgent) === 'windows';
const NODE_PROGRAMS: readonly string[] = ['Node', 'node', 'npm'];
const nodeHelp = (program: string) => {
  if (!NODE_PROGRAMS.includes(program)) {
    return '';
  }
  if (mac) {
    return ': instala Node.js (en la terminal, «brew install node») y vuelve a abrir Nitu';
  }
  return onWindows()
    ? ': instala Node.js (en PowerShell, «winget install OpenJS.NodeJS.LTS») y vuelve a abrir Nitu'
    : '';
};
const javaHelp = (version: number) => {
  if (mac) {
    return `instálalo (en la terminal, «brew install --cask temurin@${version}») y vuelve a abrir Nitu.`;
  }
  return onWindows()
    ? `instálalo (en PowerShell, «winget install EclipseAdoptium.Temurin.${version}.JDK») y vuelve a abrir Nitu.`
    : 'instálalo con el gestor de paquetes de tu sistema y vuelve a abrir Nitu.';
};

export const failures = {
  system: ({ detail }: { detail: string }) => detail,
  noReason: 'se ha cerrado sin decir por qué',

  nameInvalid: 'Escribe solo un nombre válido',
  nameWithPath: 'Escribe un nombre válido, sin «..» ni rutas completas',
  nameTaken: 'Ya existe algo con ese nombre',
  nameCharacter: ({ character }: { character: string }) => `Windows no admite «${character}» en los nombres`,
  nameControlCharacter: 'Windows no admite caracteres de control en los nombres',
  nameReserved: ({ name }: { name: string }) => `«${name}» es un nombre reservado por Windows`,
  nameEnding: 'Windows no admite nombres acabados en punto o espacio',
  nameTakenIn: ({ name, place }: { name: string; place: string }) => `Ya hay un «${name}» en ${place}`,
  folderMissing: 'La carpeta no existe',
  notAFolder: 'Esto no es una carpeta',
  notAFile: 'esto no es un archivo',
  readFolderDenied: 'No hay permiso para leer la carpeta',
  readFolderFailed: ({ cause }: { cause: string }) => `No se ha podido leer la carpeta: ${cause}`,
  createDenied: 'No hay permiso para crear aquí',
  createFailed: ({ cause }: { cause: string }) => `No se ha podido crear: ${cause}`,
  renameFailed: ({ cause }: { cause: string }) => `No se ha podido renombrar: ${cause}`,
  entryInUse: ({ name }: { name: string }) => `«${name}» está en uso: cierra las terminales o los programas que lo tengan abierto`,
  duplicateFailed: ({ cause }: { cause: string }) => `No se ha podido duplicar: ${cause}`,
  projectMissing: 'No se encuentra el proyecto',
  cannotMove: 'Eso no se puede mover',
  entryGone: ({ name }: { name: string }) => `«${name}» ya no existe`,
  destinationGone: 'La carpeta de destino ya no existe',
  moveOutsideProject: 'Solo se puede mover dentro del proyecto',
  moveProjectFolder: 'La carpeta del proyecto no se puede mover',
  moveGit: 'Lo que hay en «.git» no se puede mover',
  moveIntoItself: ({ name }: { name: string }) => `«${name}» no se puede mover dentro de sí misma`,
  moveAcrossDisks: ({ name }: { name: string }) => `«${name}» no se puede mover a otro disco`,
  moveDenied: ({ name }: { name: string }) => `No hay permiso para mover «${name}»`,
  moveFailed: ({ name, cause }: { name: string; cause: string }) => `No se ha podido mover «${name}»: ${cause}`,
  trashNotRecyclable: 'No cabe en la papelera o esta unidad no la tiene: no se ha eliminado',
  trashInUse: 'Está en uso por otro programa: no se ha eliminado',
  trashDenied: 'No tienes permiso para eliminarlo',
  trashFailed: ({ cause }: { cause: string }) => `No se ha podido usar la papelera: ${cause}`,
  notTrashed: 'No se ha podido mover a la papelera',
  noContainingFolder: 'No tiene carpeta contenedora',
  openFolderFailed: ({ cause }: { cause: string }) => `No se ha podido abrir la carpeta: ${cause}`,
  readFileFailed: ({ cause }: { cause: string }) => `No se ha podido leer el archivo: ${cause}`,
  saveDenied: 'No hay permiso para guardar el archivo',
  diskReadOnly: 'El disco es de solo lectura',
  diskFull: 'No queda espacio en el disco',
  saveFailed: ({ cause }: { cause: string }) => `No se ha podido guardar el archivo: ${cause}`,
  previewFailed: 'No se ha podido preparar la vista',
  noFonts: 'No se ha encontrado ninguna letra en el sistema.',
  searchFailed: ({ cause }: { cause: string }) => `La búsqueda ha fallado: ${cause}`,

  dataFolderMissing: ({ cause }: { cause: string }) => `No se ha encontrado la carpeta de datos: ${cause}`,
  readDataFailed: ({ cause }: { cause: string }) => `No se han podido leer los datos: ${cause}`,
  writeDataFailed: ({ cause }: { cause: string }) => `No se han podido guardar los datos: ${cause}`,
  setAsideDataFailed: ({ cause }: { cause: string }) => `No se han podido apartar los datos dañados: ${cause}`,
  checkDataFolderFailed: ({ cause }: { cause: string }) => `No se ha podido revisar la carpeta de datos: ${cause}`,
  copyDataFailed: ({ cause }: { cause: string }) => `No se ha podido copiar los datos: ${cause}`,
  dataUnreadable: 'No se han podido leer los datos',
  readDraftsFailed: ({ cause }: { cause: string }) => `No se han podido leer los textos sin guardar: ${cause}`,
  writeDraftFailed: ({ cause }: { cause: string }) => `No se ha podido conservar el texto sin guardar: ${cause}`,
  deleteDraftFailed: ({ cause }: { cause: string }) => `No se ha podido borrar el texto sin guardar: ${cause}`,

  programMissing: ({ program }: { program: string }) => `No se encuentra ${program}${nodeHelp(program)}`,
  programNotFound: ({ program }: { program: string }) => `No se encuentra ${program}${nodeHelp(program)}.`,
  programFailed: ({ program, cause }: { program: string; cause: string }) => `${program} ha fallado: ${cause}`,
  programsNotFound: ({ programs }: { programs: readonly string[] }) =>
    `No se ha encontrado «${programs.join('» ni «')}» en el PATH.`,
  argumentNotSafe: ({ argument }: { argument: string }) =>
    `No se puede pasar «${argument}» a un .cmd de forma segura: no admite comillas dobles ni saltos de línea.`,
  argumentsTooLong: 'Los argumentos son demasiado largos para un .cmd.',
  programNotOpened: ({ program, cause }: { program: string; cause: string }) => `No se pudo abrir ${program}: ${cause}`,

  gitRunFailed: ({ cause }: { cause: string }) => `No se ha podido ejecutar git: ${cause}`,
  changesUnreadable: 'git no ha podido leer los cambios',
  changesFailed: ({ cause }: { cause: string }) => `git no ha podido leer los cambios: ${cause}`,
  diffFailed: ({ cause }: { cause: string }) => `git no ha podido leer el diff: ${cause}`,
  notARepository: 'Esta carpeta no es un repositorio de git',
  fileOutsideProject: 'El archivo está fuera del proyecto',

  repositoryWithoutCommits: 'El repositorio todavía no tiene ningún commit',
  branchNameInvalid: 'El nombre de la rama no es válido',
  branchExists: ({ branch }: { branch: string }) => `La rama «${branch}» ya existe`,
  branchInUse: ({ branch, path }: { branch: string; path: string }) =>
    `La rama «${branch}» ya está abierta en otro worktree: ${path}`,
  branchGone: ({ branch }: { branch: string }) => `La rama «${branch}» ya no existe`,
  folderExists: ({ path }: { path: string }) => `La carpeta ya existe: ${path}`,
  worktreeFailed: ({ cause }: { cause: string }) => `No se ha podido crear el worktree: ${cause}`,
  notAWorktree: 'Esa carpeta no es un worktree de este repositorio. No se ha borrado nada.',
  worktreeLocked: ({ reason }: { reason: string }) =>
    reason ? `El worktree está bloqueado en Git: ${reason}` : 'El worktree está bloqueado en Git.',
  worktreeHoldsRepository: ({ path }: { path: string }) =>
    `El worktree tiene dentro otra carpeta del repositorio y no se borra: ${path}`,
  worktreeNotRemoved: ({ cause }: { cause: string }) => `No se ha podido borrar el worktree: ${cause}`,

  githubOffline: 'No se puede conectar con GitHub. Comprueba la conexión.',
  githubTimedOut: 'GitHub no ha respondido a tiempo.',
  githubRateLimited: 'Se ha agotado el límite de consultas de GitHub. Vuelve a intentarlo más tarde.',
  githubUnavailable: 'GitHub no está disponible ahora mismo. Vuelve a intentarlo más tarde.',
  githubError: ({ detail }: { detail: string }) => `GitHub ha respondido con un error: ${detail}`,
  githubNoSession: 'No hay ninguna sesión de GitHub iniciada en gh.',
  githubNoScope: 'A tu sesión de gh le falta el permiso «project».',
  ghOutdated: 'Tu versión de gh es antigua. Actualízala para ver las issues.',
  ghUnreadable: 'gh ha dado una respuesta que no se entiende.',
  ghRunFailed: ({ cause }: { cause: string }) => `No se ha podido ejecutar gh: ${cause}`,
  repositoryNoAccess: ({ repository }: { repository: string }) =>
    `No se puede abrir ${repository}: no existe o tu cuenta no tiene acceso.`,
  issuesDisabled: ({ repository }: { repository: string }) => `${repository} tiene las issues desactivadas.`,
  boardNameMissing: 'El tablero necesita un nombre.',
  boardLinkNotAllowed: 'Tu cuenta no tiene permiso para enlazarlo.',
  boardGone: 'El tablero o su columna ya no existen.',
  labelNotCreated: ({ label }: { label: string }) => `No se ha podido crear la etiqueta «${label}».`,
  issueTitleLength: ({ max }: { max: number }) => `El título tiene que tener entre 1 y ${max} caracteres.`,
  issueGone: ({ number }: { number: number }) => `La issue #${number} ya no existe.`,
  issueClosed: ({ number }: { number: number }) => `La issue #${number} ya está cerrada.`,
  issueNotAssigned: ({ number, cause }: { number: number; cause: string }) =>
    `La issue #${number} ha pasado a «Haciendo», pero no se te ha podido asignar. ${cause}`,
  issueNotClosed: ({ number, cause }: { number: number; cause: string }) =>
    `La issue #${number} ha pasado a «Hecho», pero no se ha podido cerrar. ${cause}`,

  hooksFailed: ({ cause }: { cause: string }) => `No se pudieron preparar los hooks: ${cause}`,
  agentAlertsNotRemoved: ({ agent, cause }: { agent: string; cause: string }) =>
    `No se han podido quitar los avisos de «${agent}»: ${cause}`,
  alertServerClosed: 'el servidor de avisos está cerrado',
  unexpectedFormat: 'el archivo no tiene el formato esperado',
  unknownTerminal: 'No se sabe en qué terminal escribir',
  terminalWriteFailed: ({ cause }: { cause: string }) => `No se ha podido escribir en la terminal: ${cause}`,
  terminalTooMuchText: 'La terminal no admite tanto texto de golpe',
  processNotEnded: 'El proceso no ha terminado',
  folderInUse: ({ programs }: { programs: readonly string[] }) =>
    programs.length
      ? `La carpeta sigue en uso: ${programs.join(', ')}. Ciérralo y vuelve a intentarlo.`
      : 'La carpeta sigue en uso por otro programa. Ciérralo y vuelve a intentarlo.',
  workingFolderInvalid: ({ path }: { path: string }) =>
    `La carpeta de trabajo no existe o no es una ruta completa: ${path}`,

  downloadOffline: 'No se ha podido descargar: comprueba la conexión a internet.',
  downloadMismatch: 'La descarga no coincide con la esperada.',
  installDiskFull: 'No queda espacio en el disco.',
  installFailed: ({ cause }: { cause: string }) => `No se ha podido instalar: ${cause}`,
  uninstallFailed: ({ cause }: { cause: string }) => `No se ha podido desinstalar: ${cause}`,
  alreadyInstalling: 'Ya se está instalando',
  packageInUse: 'el paquete está en uso por otro programa. Ciérralo y vuelve a intentarlo.',
  languageNotInstallable: 'Ese lenguaje todavía no se puede instalar',

  serverGone: 'El servidor de lenguaje ya no está en marcha',
  startFailed: ({ cause }: { cause: string }) => `No se ha podido arrancar: ${cause}`,
  prepareFailed: ({ cause }: { cause: string }) => `No se ha podido preparar: ${cause}`,
  typescriptServerMissing: 'El servidor de TypeScript no está instalado',
  angularServerMissing: 'El servidor de Angular no está instalado',
  javaMissing: ({ minimum }: { minimum: number }) =>
    `Falta Java ${minimum} o posterior para ver los errores de Java: ${javaHelp(minimum)}`,
  javaTooOld: ({ version, minimum }: { version: number; minimum: number }) =>
    `Tienes Java ${version} y hace falta Java ${minimum} o posterior: ${javaHelp(minimum)}`,
  javaDataKept: ({ cause }: { cause: string }) => `No se han podido borrar los datos de Java del proyecto: ${cause}`,
  javaPackageMissing: 'El paquete de Java no está instalado',
  javaDependenciesOffline: 'no hay conexión a internet para descargar sus dependencias.',

  checkNotAllowed: 'No hay permiso para buscar errores en este proyecto',
  checkFailed: ({ cause }: { cause: string }) => `La comprobación ha fallado: ${cause}`,
  noTypescript: 'No hay TypeScript instalado en este proyecto',
  noAngular: 'No hay Angular instalado en este proyecto',
  typeConfigGone: 'La configuración de TypeScript ya no está en el proyecto',
  typescriptRunFailed: ({ cause }: { cause: string }) => `No se ha podido ejecutar TypeScript: ${cause}`,
  typescriptFailed: ({ cause }: { cause: string }) => `TypeScript ha fallado: ${cause}`,
  angularRunFailed: ({ cause }: { cause: string }) => `No se ha podido ejecutar Angular: ${cause}`,
  angularFailed: ({ cause }: { cause: string }) => `Angular ha fallado: ${cause}`,
  webCheckFailed: ({ cause }: { cause: string }) => `No se han podido revisar los estilos y el HTML: ${cause}`,
  webCheckCrashed: ({ cause }: { cause: string }) => `La revisión de estilos y HTML ha fallado: ${cause}`,

  updateCheckFailed: ({ cause }: { cause: string }) => `No se ha podido buscar actualizaciones: ${cause}`,
  updateDownloadFailed: ({ cause }: { cause: string }) => `No se ha podido descargar la actualización: ${cause}`,
  updateInstallFailed: ({ cause }: { cause: string }) => `No se ha podido instalar la actualización: ${cause}`,
  updateUntrusted: 'La firma de la actualización no es válida',
  updateNotAllowed: 'Esta copia de Nitu no se actualiza sola',
  updateNotFound: 'No hay ninguna actualización preparada',

  clipboardFailed: ({ cause }: { cause: string }) => `No se ha podido leer el portapapeles: ${cause}`,

  spellingUnavailable: ({ cause }: { cause: string }) => `No se ha podido revisar la ortografía: ${cause}`,
};
