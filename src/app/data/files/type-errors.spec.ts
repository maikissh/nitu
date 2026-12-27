import { CodeError } from '../models';
import { buildErrorMarks, errorCountAt, hasErrorsInside, mergeErrors } from './type-errors';

function error(path: string, line = 1, column = 1, message = 'Wrong'): CodeError {
  return { path, line, column, code: 'TS2322', message };
}

describe('mergeErrors', () => {
  it('counts once an error found by two configurations and sorts by path and line', () => {
    const files = mergeErrors('/code', [
      [error('/code/src/b.ts', 9), error('/code/src/b.ts', 2, 8), error('/code/a.ts')],
      [error('/code/src/b.ts', 9), error('/code/src/b.ts', 2, 3)],
    ]);

    expect(files.map(({ relative }) => relative)).toEqual(['a.ts', 'src/b.ts']);
    expect(files[1].errors.map(({ line, column }) => [line, column])).toEqual([
      [2, 3],
      [2, 8],
      [9, 1],
    ]);
  });

  it('leaves out what is outside the project', () => {
    const outside = [error('/other/a.ts'), error('/code-more/a.ts'), error('/code/../a.ts')];

    expect(mergeErrors('/code', [outside])).toEqual([]);
  });

  it('lets the errors of an opened file replace the checked ones', () => {
    const checked = [[error('/code/a.ts', 1), error('/code/b.ts', 1)]];
    const opened = new Map([
      ['/code/a.ts', [error('/code/a.ts', 5)]],
      ['/code/b.ts', []],
    ]);

    const files = mergeErrors('/code', checked, opened);

    expect(files.map(({ path, errors }) => [path, errors[0].line])).toEqual([['/code/a.ts', 5]]);
  });

  it('reads Windows paths without telling apart their letter case', () => {
    const files = mergeErrors('C:\\code\\Web', [
      [error('C:/code/web/src/a.ts'), error('c:\\Code\\Web\\src\\a.ts', 2)],
    ]);

    expect(files.map(({ relative, errors }) => [relative, errors.length])).toEqual([['src\\a.ts', 2]]);
  });
});

describe('buildErrorMarks', () => {
  it('marks each file with its count and every folder that holds it below the root', () => {
    const marks = buildErrorMarks(
      '/code',
      mergeErrors('/code', [[error('/code/src/app/a.ts'), error('/code/src/app/a.ts', 2)]]),
    );

    expect(errorCountAt(marks, '/code/src/app/a.ts')).toBe(2);
    expect(errorCountAt(marks, '/code/src/app/b.ts')).toBe(0);
    expect(hasErrorsInside(marks, '/code/src')).toBe(true);
    expect(hasErrorsInside(marks, '/code/src/app')).toBe(true);
    expect([...marks.folders]).not.toContain('/code');
  });
});
