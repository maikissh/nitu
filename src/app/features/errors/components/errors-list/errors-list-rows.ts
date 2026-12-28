import { FileErrors } from '../../../../data/files/language/type-errors';
import { CodeError } from '../../../../data/models';
import { fileName } from '../../../../data/values/paths/file-paths';

interface Row {
  id: string;
  path: string;
  name: string;
  position: number;
  siblings: number;
}

export interface FileRow extends Row {
  kind: 'file';
  folder: string;
  count: number;
  warnings: number;
  expanded: boolean;
  description: string;
}

export interface ErrorRow extends Row {
  kind: 'error';
  line: number;
  column: number;
  message: string;
  warning: boolean;
  title: string;
  error: CodeError;
}

export type ErrorsListRow = FileRow | ErrorRow;

export function buildErrorRows(
  files: readonly FileErrors[],
  collapsed: ReadonlySet<string>,
): ErrorsListRow[] {
  return files.flatMap(({ path, relative, errors }, index) => {
    const name = fileName(path);
    const expanded = !collapsed.has(path);
    const warnings = errors.filter((error) => error.severity === 'warning').length;
    const count = errors.length - warnings;
    const file: FileRow = {
      kind: 'file',
      id: path,
      path,
      name,
      folder: relative.slice(0, -name.length - 1),
      count,
      warnings,
      expanded,
      description: describe(count, warnings),
      position: index + 1,
      siblings: files.length,
    };
    const inside = (expanded ? errors : []).map((error, position): ErrorRow => {
      const { line, column, code, message, severity } = error;
      return {
        kind: 'error',
        id: JSON.stringify([path, line, column, code, message]),
        path,
        name,
        line,
        column,
        message: message.split('\n')[0],
        warning: severity === 'warning',
        title: code ? `${message} (${code})` : message,
        error,
        position: position + 1,
        siblings: errors.length,
      };
    });
    return [file, ...inside];
  });
}

function describe(errors: number, warnings: number): string {
  return [
    errors && `${errors} ${errors === 1 ? 'error' : 'errores'}`,
    warnings && `${warnings} ${warnings === 1 ? 'aviso' : 'avisos'}`,
  ]
    .filter(Boolean)
    .join(' y ');
}
