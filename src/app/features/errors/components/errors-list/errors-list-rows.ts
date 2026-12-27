import { FileErrors } from '../../../../data/files/type-errors';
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
  expanded: boolean;
  description: string;
}

export interface ErrorRow extends Row {
  kind: 'error';
  line: number;
  column: number;
  message: string;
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
    const count = errors.length;
    const file: FileRow = {
      kind: 'file',
      id: path,
      path,
      name,
      folder: relative.slice(0, -name.length - 1),
      count,
      expanded,
      description: `${count} ${count === 1 ? 'error' : 'errores'}`,
      position: index + 1,
      siblings: files.length,
    };
    const inside = (expanded ? errors : []).map((error, position): ErrorRow => {
      const { line, column, code, message } = error;
      return {
        kind: 'error',
        id: JSON.stringify([path, line, column, code, message]),
        path,
        name,
        line,
        column,
        message: message.split('\n')[0],
        title: `${message} (${code})`,
        error,
        position: position + 1,
        siblings: count,
      };
    });
    return [file, ...inside];
  });
}
