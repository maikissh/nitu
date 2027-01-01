import { Extension } from '@codemirror/state';

import { readTextFile, statFiles } from '../../../../../data/files/contents/text-files';
import { FileContents } from '../../../../../data/models';
import { folderExists } from '../../../../../data/projects/folders/project-folders';
import { loadLanguage } from '../../view/setup/editor-languages';
import { DiskFile } from '../contents/editor-document';

export async function readDisk(path: string): Promise<DiskFile> {
  const stamp = await statFiles([path])
    .then(([found]) => (found.kind === 'found' ? formatStamp(found) : null))
    .catch(() => null);
  const [file, language] = await Promise.all([
    readTextFile(path).catch((): FileContents | null => null),
    loadLanguage(path).catch((): Extension => []),
  ]);
  return { file, language, stamp };
}

export function formatStamp({ modified, size }: { modified: string; size: number }): string {
  return `${modified} ${size}`;
}

export function isFolderThere(project: string): Promise<boolean> {
  return folderExists(project).catch(() => false);
}

export function isMissing(file: FileContents | null): boolean {
  return file?.kind === 'unreadable' && file.reason === 'missing';
}
