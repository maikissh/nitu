import { AppData } from '../../models';
import { isSamePath, normalizePath } from '../../values/paths/file-paths';

export function isFileInCode(files: readonly string[], path: string): boolean {
  return files.some((file) => isSamePath(file, path));
}

export function setFileInCode(data: AppData, path: string, inCode: boolean): AppData | null {
  const files = data.codeFiles ?? [];
  if (!path || isFileInCode(files, path) === inCode) {
    return null;
  }
  return {
    ...data,
    codeFiles: inCode
      ? [...files, normalizePath(path)]
      : files.filter((file) => !isSamePath(file, path)),
  };
}
