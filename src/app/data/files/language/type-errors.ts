import { invoke } from '@tauri-apps/api/core';

import { locale } from '../../../texts/texts';
import { CodeError, ErrorSource, TypeCheck, TypeSetup } from '../../models';
import { comparablePath, isPathInside, normalizePath } from '../../values/paths/file-paths';

export interface FileErrors {
  path: string;
  relative: string;
  errors: CodeError[];
}

export interface OpenedErrors {
  path: string;
  source: ErrorSource;
  errors: readonly CodeError[];
}

export interface ErrorMarks {
  files: ReadonlyMap<string, number>;
  folders: ReadonlySet<string>;
  warningFiles: ReadonlySet<string>;
  warningFolders: ReadonlySet<string>;
}

const TEMPLATE_PARSE_CODE = 'NG5002';
const TEMPLATE_STRUCTURE =
  /^(Unexpected closing (tag|block)|Unclosed block|Unexpected character "EOF"|Opening tag .* not terminated|Invalid ICU|Only void|Void elements)/;

export function findTypeConfigs(project: string): Promise<TypeSetup> {
  return invoke<TypeSetup>('find_type_configs', { project });
}

export function checkTypeConfig(project: string, config: string, id: number): Promise<TypeCheck> {
  return invoke<TypeCheck>('check_type_config', { project, config, id });
}

export function checkWebFiles(project: string, id: number): Promise<TypeCheck> {
  return invoke<TypeCheck>('check_web_files', { project, id });
}

export function isRepeatedByHtmlCheck({ code, message }: { code: string; message: string }): boolean {
  return code === TEMPLATE_PARSE_CODE && TEMPLATE_STRUCTURE.test(message);
}

export function cancelTypeCheck(id: number): Promise<void> {
  return invoke('cancel_type_check', { id });
}

export function mergeErrors(
  root: string,
  checked: readonly (readonly CodeError[])[],
  opened: readonly OpenedErrors[] = [],
): FileErrors[] {
  const sourceKey = (source: ErrorSource, path: string) => `${source}\n${comparablePath(path)}`;
  const replaced = new Set(opened.map(({ source, path }) => sourceKey(source, path)));
  const all = [
    ...checked.flat().filter((error) => !replaced.has(sourceKey(error.source, error.path))),
    ...opened.flatMap(({ errors }) => errors),
  ];
  const files = new Map<string, { path: string; errors: Map<string, CodeError> }>();
  for (const error of all) {
    if (!isPathInside(error.path, root)) {
      continue;
    }
    const key = comparablePath(error.path);
    const file = files.get(key) ?? { path: normalizePath(error.path), errors: new Map() };
    files.set(key, file);
    const same = JSON.stringify([error.line, error.column, error.code, error.problem ?? error.message]);
    if (file.errors.get(same)?.severity !== 'error') {
      file.errors.set(same, error);
    }
  }
  const prefix = normalizePath(root).length;
  return [...files.values()]
    .map(({ path, errors }) => ({
      path,
      relative: path.slice(prefix).replace(/^[\\/]/, ''),
      errors: withoutRepeated([...errors.values()]).sort(
        (first, second) =>
          Number(first.severity === 'warning') - Number(second.severity === 'warning') ||
          first.line - second.line ||
          first.column - second.column,
      ),
    }))
    .sort((first, second) => first.relative.localeCompare(second.relative, locale(), { numeric: true }));
}

function withoutRepeated(errors: CodeError[]): CodeError[] {
  return errors.some((error) => error.source === 'web')
    ? errors.filter((error) => error.source !== 'angular' || !isRepeatedByHtmlCheck(error))
    : errors;
}

export function buildErrorMarks(root: string, files: readonly FileErrors[]): ErrorMarks {
  const counts = new Map<string, number>();
  const folders = new Set<string>();
  const warningFiles = new Set<string>();
  const warningFolders = new Set<string>();
  const top = comparablePath(root);
  for (const { path, errors } of files) {
    const key = comparablePath(path);
    const count = errors.filter((error) => error.severity === 'error').length;
    if (count) {
      counts.set(key, count);
    } else {
      warningFiles.add(key);
    }
    let folder = key.slice(0, Math.max(key.lastIndexOf('/'), key.lastIndexOf('\\')));
    while (folder.length > top.length) {
      (count ? folders : warningFolders).add(folder);
      folder = folder.slice(0, Math.max(folder.lastIndexOf('/'), folder.lastIndexOf('\\')));
    }
  }
  return { files: counts, folders, warningFiles, warningFolders };
}

export function errorCountAt(marks: ErrorMarks, path: string): number {
  return marks.files.get(comparablePath(path)) ?? 0;
}

export function hasErrorsInside(marks: ErrorMarks, folder: string): boolean {
  return marks.folders.has(comparablePath(folder));
}

export function hasOnlyWarnings(marks: ErrorMarks, path: string): boolean {
  return marks.warningFiles.has(comparablePath(path));
}

export function hasWarningsInside(marks: ErrorMarks, folder: string): boolean {
  return marks.warningFolders.has(comparablePath(folder));
}
