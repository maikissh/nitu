import { changeFor } from '../../../../../data/files/git/git-changes';
import {
  ErrorMarks,
  errorCountAt,
  hasErrorsInside,
  hasOnlyWarnings,
  hasWarningsInside,
} from '../../../../../data/files/language/type-errors';
import { TreeRow } from './file-tree-rows';

export function markTreeEntry(
  entry: TreeRow | null,
  changes: Parameters<typeof changeFor>[0],
  marks: ErrorMarks,
) {
  const change = entry && !entry.ignored ? changeFor(changes, entry.id) : null;
  const errorCount = entry?.kind === 'file' ? errorCountAt(marks, entry.id) : 0;
  const failing = errorCount > 0 || (entry?.kind === 'folder' && hasErrorsInside(marks, entry.id));
  const warned =
    !failing &&
    ((entry?.kind === 'file' && hasOnlyWarnings(marks, entry.id)) ||
      (entry?.kind === 'folder' && hasWarningsInside(marks, entry.id)));
  return { change, errorCount, failing, warned };
}
