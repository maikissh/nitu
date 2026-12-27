import { GitChangeKind, LineCount, ListedChange } from '../../../../data/models';
import { fileName, normalizePath } from '../../../../data/values/paths/file-paths';

export interface ChangeRow {
  path: string;
  previousPath: string | null;
  name: string;
  folder: string;
  kind: GitChangeKind;
  letter: string;
  lines: string;
  title: string;
  description: string;
}

const LETTERS: Record<GitChangeKind, string> = { modified: 'M', new: 'U', deleted: 'D' };
const KINDS: Record<GitChangeKind, string> = {
  modified: 'modificado',
  new: 'nuevo',
  deleted: 'borrado',
};

export function buildChangeRows(root: string, changes: readonly ListedChange[]): ChangeRow[] {
  const prefix = normalizePath(root);
  const relative = (path: string) => normalizePath(path).slice(prefix.length).replace(/^[\\/]/, '');
  return changes
    .map((change) => ({ change, from: relative(change.path) }))
    .sort((first, second) => first.from.localeCompare(second.from, 'es', { numeric: true }))
    .map(({ change: { path, previousPath, kind, lines }, from }) => {
      const name = fileName(path);
      const previous = previousPath === null ? null : relative(previousPath);
      return {
        path,
        previousPath,
        name,
        folder: from.slice(0, -name.length - 1),
        kind,
        letter: LETTERS[kind],
        lines: lines ? `+${lines.added} −${lines.removed}` : '',
        title: previous === null ? from : `Antes: ${previous}`,
        description: [
          KINDS[kind],
          ...(previous === null ? [] : [`antes ${previous}`]),
          ...(lines ? describeLines(lines) : []),
        ].join(', '),
      };
    });
}

function describeLines({ added, removed }: LineCount): string[] {
  return [
    `${added} ${added === 1 ? 'línea añadida' : 'líneas añadidas'}`,
    `${removed} ${removed === 1 ? 'quitada' : 'quitadas'}`,
  ];
}
