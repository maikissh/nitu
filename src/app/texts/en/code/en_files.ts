import { systemFor } from '../../../data/values/system/system';
import type { files as base } from '../../es/code/es_files';

const mac = systemFor(navigator.userAgent) === 'macos';

export const files: typeof base = {
  searchLabel: 'Find a file in the project',
  notOpened: 'Couldn’t open the file.',
  copyWord: 'copy',
  treeOf: (folder: string) => `Files in ${folder}`,
  newName: 'New name',
  newFolderName: 'New folder name',
  newFileName: 'New file name',
  cut: 'cut',
  ignored: 'ignored by git',
  withErrors: 'has errors',
  withWarnings: 'has warnings',
  untracked: 'new, not committed',
  modified: 'modified, not committed',
  unsaved: 'There are unsaved changes: save or close them first.',
  linksMissing: (names) => `Copied, but these links are missing: ${names}`,
  moved: (name: string, folder: string) => `Moved “${name}” to ${folder}`,
  movedBack: (name: string, folder: string) => `Moved “${name}” back to ${folder}`,
  menu: {
    newFile: 'New file',
    newFolder: 'New folder',
    copyPath: 'Copy path',
    copyRelativePath: 'Copy relative path',
    duplicate: 'Duplicate',
    reveal: mac ? 'Show in Finder' : 'Open containing folder',
    rename: 'Rename',
    cut: 'Cut',
    paste: 'Paste',
  },
};
