import { systemFor } from '../../../data/values/system/system';

const mac = systemFor(navigator.userAgent) === 'macos';

export const files = {
  searchLabel: 'Buscar archivo en el proyecto',
  notOpened: 'No se ha podido abrir el archivo.',
  copyWord: 'copia',
  treeOf: (folder: string) => `Archivos de ${folder}`,
  newName: 'Nuevo nombre',
  newFolderName: 'Nombre de la nueva carpeta',
  newFileName: 'Nombre del nuevo archivo',
  cut: 'cortado',
  ignored: 'ignorado por git',
  withErrors: 'con errores',
  withWarnings: 'con avisos',
  untracked: 'nuevo sin commit',
  modified: 'modificado sin commit',
  unsaved: 'Hay cambios sin guardar: guárdalos o ciérralos antes.',
  linksMissing: (names: string) => `Copia hecha, pero faltan estos enlaces: ${names}`,
  moved: (name: string, folder: string) => `«${name}» se ha movido a ${folder}`,
  movedBack: (name: string, folder: string) => `«${name}» ha vuelto a ${folder}`,
  menu: {
    newFile: 'Nuevo archivo',
    newFolder: 'Nueva carpeta',
    copyPath: 'Copiar ruta',
    copyRelativePath: 'Copiar ruta relativa',
    duplicate: 'Duplicar',
    reveal: mac ? 'Mostrar en Finder' : 'Abrir carpeta contenedora',
    rename: 'Renombrar',
    cut: 'Cortar',
    paste: 'Pegar',
  },
};
