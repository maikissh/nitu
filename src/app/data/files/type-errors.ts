import { invoke } from '@tauri-apps/api/core';

import { CodeError, TypeCheck, TypeSetup } from '../models';
import { comparablePath, isPathInside, normalizePath } from '../values/paths/file-paths';

export interface FileErrors {
  path: string;
  relative: string;
  errors: CodeError[];
}

export interface ErrorMarks {
  files: ReadonlyMap<string, number>;
  folders: ReadonlySet<string>;
}

export function findTypeConfigs(project: string): Promise<TypeSetup> {
  return invoke<TypeSetup>('find_type_configs', { project });
}

export function checkTypeConfig(project: string, config: string, id: number): Promise<TypeCheck> {
  return invoke<TypeCheck>('check_type_config', { project, config, id });
}

export function cancelTypeCheck(id: number): Promise<void> {
  return invoke('cancel_type_check', { id });
}

export function mergeErrors(
  root: string,
  checked: readonly (readonly CodeError[])[],
  opened: ReadonlyMap<string, readonly CodeError[]> = new Map(),
): FileErrors[] {
  const replaced = new Set([...opened.keys()].map(comparablePath));
  const all = [
    ...checked.flat().filter((error) => !replaced.has(comparablePath(error.path))),
    ...[...opened.values()].flat(),
  ];
  const files = new Map<string, { path: string; errors: Map<string, CodeError> }>();
  for (const error of all) {
    if (!isPathInside(error.path, root)) {
      continue;
    }
    const key = comparablePath(error.path);
    const file = files.get(key) ?? { path: normalizePath(error.path), errors: new Map() };
    files.set(key, file);
    file.errors.set(JSON.stringify([error.line, error.column, error.code, error.message]), error);
  }
  const prefix = normalizePath(root).length;
  return [...files.values()]
    .map(({ path, errors }) => ({
      path,
      relative: path.slice(prefix).replace(/^[\\/]/, ''),
      errors: [...errors.values()].sort(
        (first, second) => first.line - second.line || first.column - second.column,
      ),
    }))
    .sort((first, second) => first.relative.localeCompare(second.relative, 'es', { numeric: true }));
}

export function buildErrorMarks(root: string, files: readonly FileErrors[]): ErrorMarks {
  const counts = new Map<string, number>();
  const folders = new Set<string>();
  const top = comparablePath(root);
  for (const { path, errors } of files) {
    const key = comparablePath(path);
    counts.set(key, errors.length);
    let folder = key.slice(0, Math.max(key.lastIndexOf('/'), key.lastIndexOf('\\')));
    while (folder.length > top.length) {
      folders.add(folder);
      folder = folder.slice(0, Math.max(folder.lastIndexOf('/'), folder.lastIndexOf('\\')));
    }
  }
  return { files: counts, folders };
}

export function errorCountAt(marks: ErrorMarks, path: string): number {
  return marks.files.get(comparablePath(path)) ?? 0;
}

export function hasErrorsInside(marks: ErrorMarks, folder: string): boolean {
  return marks.folders.has(comparablePath(folder));
}
