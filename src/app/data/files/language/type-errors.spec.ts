import { useLocale } from '../../../texts/texts';
import { CodeError } from '../../models';
import { buildErrorMarks, errorCountAt, hasErrorsInside, mergeErrors } from './type-errors';

function error(path: string, line = 1, column = 1, message = 'Wrong'): CodeError {
  return { path, line, column, code: 'TS2322', message, severity: 'error', source: 'typescript' };
}

describe('mergeErrors', () => {
  afterEach(() => useLocale('es'));

  it('orders the files by the active language', () => {
    const order = () =>
      mergeErrors('/code', [[error('/code/nz.ts'), error('/code/ña.ts')]]).map((file) => file.relative);
    expect(order()).toEqual(['nz.ts', 'ña.ts']);

    useLocale('en');
    expect(order()).toEqual(['ña.ts', 'nz.ts']);
  });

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
    const opened = [
      { path: '/code/a.ts', source: 'typescript' as const, errors: [error('/code/a.ts', 5)] },
      { path: '/code/b.ts', source: 'typescript' as const, errors: [] },
    ];

    const files = mergeErrors('/code', checked, opened);

    expect(files.map(({ path, errors }) => [path, errors[0].line])).toEqual([['/code/a.ts', 5]]);
  });

  it('replaces only what comes from the same source and counts once what two sources say', () => {
    const template: CodeError = { ...error('/code/a.ts', 7), code: 'NG1', source: 'angular' };
    const twice: CodeError = { ...error('/code/a.ts', 5), severity: 'warning', source: 'angular' };
    const opened = [
      { path: '/code/a.ts', source: 'typescript' as const, errors: [error('/code/a.ts', 5)] },
      { path: '/code/a.ts', source: 'angular' as const, errors: [twice, template] },
    ];

    const [file] = mergeErrors('/code', [[error('/code/a.ts', 1)]], opened);

    expect(file.errors.map(({ line, severity }) => [line, severity])).toEqual([
      [5, 'error'],
      [7, 'error'],
    ]);
    expect(
      mergeErrors('/code', [[template]], [opened[0]])[0].errors.map(({ line }) => line),
    ).toEqual([5, 7]);
  });

  it('reads Windows paths without telling apart their letter case', () => {
    const files = mergeErrors('C:\\code\\Web', [
      [error('C:/code/web/src/a.ts'), error('c:\\Code\\Web\\src\\a.ts', 2)],
    ]);

    expect(files.map(({ relative, errors }) => [relative, errors.length])).toEqual([['src\\a.ts', 2]]);
  });
});

describe('mergeErrors with warnings', () => {
  const warning = (path: string, line: number): CodeError => ({
    ...error(path, line),
    code: '',
    severity: 'warning',
    source: 'web',
  });

  it('puts the errors of a file before its warnings', () => {
    const [file] = mergeErrors('/code', [[warning('/code/a.css', 1), error('/code/a.css', 5)]]);

    expect(file.errors.map(({ line }) => line)).toEqual([5, 1]);
  });

  it('counts once a template mistake that Angular and the HTML check both find', () => {
    const angular = (message: string): CodeError => ({
      ...error('/code/a.html', 2, 1, message),
      code: 'NG5002',
      source: 'angular',
    });
    const html: CodeError = { ...warning('/code/a.html', 1), severity: 'error' };
    const unexpected = angular('Unexpected closing tag "div".');
    const binding = angular('Parser Error: Unexpected token');

    expect(mergeErrors('/code', [[unexpected, binding, html]])[0].errors).toEqual([html, binding]);
    expect(mergeErrors('/code', [[unexpected]])[0].errors).toEqual([unexpected]);
  });
});

describe('buildErrorMarks', () => {
  it('keeps apart the files and folders that only have warnings', () => {
    const found = (path: string, severity: CodeError['severity']): CodeError => ({
      ...error(path),
      severity,
    });
    const marks = buildErrorMarks(
      '/code',
      mergeErrors('/code', [
        [
          found('/code/styles/a.css', 'warning'),
          found('/code/pages/b.css', 'warning'),
          found('/code/pages/c.css', 'error'),
          found('/code/pages/c.css', 'warning'),
        ],
      ]),
    );

    expect([...marks.files]).toEqual([['/code/pages/c.css', 1]]);
    expect([...marks.warningFiles].sort()).toEqual(['/code/pages/b.css', '/code/styles/a.css']);
    expect([...marks.folders]).toEqual(['/code/pages']);
    expect([...marks.warningFolders].sort()).toEqual(['/code/pages', '/code/styles']);
  });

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
