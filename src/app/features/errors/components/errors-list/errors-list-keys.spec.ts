import { mergeErrors } from '../../../../data/files/language/type-errors';
import { errorsListKeyAction } from './errors-list-keys';
import { buildErrorRows } from './errors-list-rows';

describe('errorsListKeyAction', () => {
  const error = (line: number) => ({
    path: '/code/a.ts',
    line,
    column: 1,
    code: 'TS1005',
    severity: 'error' as const,
    source: 'typescript' as const,
    message: 'Wrong',
  });
  const files = mergeErrors('/code', [[error(1), error(2)]]);
  const rows = buildErrorRows(files, new Set());

  it('moves through the rows without leaving them', () => {
    expect(errorsListKeyAction(rows, 0, 'ArrowUp')).toEqual({ kind: 'move', index: 0 });
    expect(errorsListKeyAction(rows, 0, 'End')).toEqual({ kind: 'move', index: 2 });
    expect(errorsListKeyAction(rows, 2, 'ArrowDown')).toEqual({ kind: 'move', index: 2 });
    expect(errorsListKeyAction(rows, 2, 'Home')).toEqual({ kind: 'move', index: 0 });
  });

  it('folds and unfolds with the side arrows', () => {
    const folded = buildErrorRows(files, new Set(['/code/a.ts']));

    expect(errorsListKeyAction(rows, 0, 'ArrowLeft')).toEqual({ kind: 'fold', index: 0 });
    expect(errorsListKeyAction(rows, 0, 'ArrowRight')).toEqual({ kind: 'move', index: 1 });
    expect(errorsListKeyAction(rows, 2, 'ArrowLeft')).toEqual({ kind: 'move', index: 0 });
    expect(errorsListKeyAction(folded, 0, 'ArrowRight')).toEqual({ kind: 'fold', index: 0 });
    expect(errorsListKeyAction(folded, 0, 'ArrowLeft')).toBeNull();
  });

  it('opens an error and folds a file with Enter', () => {
    expect(errorsListKeyAction(rows, 1, 'Enter')).toEqual({ kind: 'open', index: 1 });
    expect(errorsListKeyAction(rows, 0, 'Enter')).toEqual({ kind: 'fold', index: 0 });
    expect(errorsListKeyAction([], 0, 'Enter')).toBeNull();
  });
});
