import { mergeErrors } from '../../../../data/files/language/type-errors';
import { buildErrorRows } from './errors-list-rows';

describe('buildErrorRows', () => {
  const error = (path: string, line: number) => ({
    path,
    line,
    column: 3,
    code: 'TS2322',
    severity: 'error' as const,
    source: 'typescript' as const,
    message: 'Type mismatch.\n  Detail.',
  });
  const files = mergeErrors('/code', [[error('/code/src/a.ts', 4), error('/code/b.ts', 1)]]);

  it('lists each file with its errors, showing the first line of each message', () => {
    const rows = buildErrorRows(files, new Set());

    expect(rows.map((row) => row.kind)).toEqual(['file', 'error', 'file', 'error']);
    expect(rows[0]).toMatchObject({ name: 'b.ts', folder: '', description: '1 error' });
    expect(rows[2]).toMatchObject({ name: 'a.ts', folder: 'src', expanded: true });
    expect(rows[3]).toMatchObject({
      message: 'Type mismatch.',
      title: 'Type mismatch.\n  Detail. (TS2322)',
      line: 4,
    });
  });

  it('tells warnings from errors and counts them apart', () => {
    const warning = { ...error('/code/a.css', 2), code: '', severity: 'warning' as const };
    const rows = buildErrorRows(mergeErrors('/code', [[warning, error('/code/a.css', 8)]]), new Set());

    expect(rows[0]).toMatchObject({ count: 1, warnings: 1, description: '1 error y 1 aviso' });
    expect(rows.slice(1)).toMatchObject([
      { line: 8, warning: false, siblings: 2 },
      { line: 2, warning: true, title: 'Type mismatch.\n  Detail.' },
    ]);
  });

  it('keeps only the file of a collapsed group', () => {
    const rows = buildErrorRows(files, new Set(['/code/b.ts']));

    expect(rows.map((row) => row.kind)).toEqual(['file', 'file', 'error']);
  });
});
