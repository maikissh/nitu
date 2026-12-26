import { AppData } from '../models';
import { isSamePath, normalizePath } from '../values/paths/file-paths';

export function isFileFormatted(files: readonly string[], path: string): boolean {
  return files.some((file) => isSamePath(file, path));
}

export function setFileFormatted(data: AppData, path: string, formatted: boolean): AppData | null {
  const files = data.formattedFiles ?? [];
  if (!path || isFileFormatted(files, path) === formatted) {
    return null;
  }
  return {
    ...data,
    formattedFiles: formatted
      ? [...files, normalizePath(path)]
      : files.filter((file) => !isSamePath(file, path)),
  };
}
