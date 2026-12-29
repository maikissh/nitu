import { Text } from '@codemirror/state';

import {
  contentChange,
  languageIdFor,
  offsetAt,
  positionAt,
  toCodeErrors,
  toProblems,
} from './language-text';

const text = Text.of(['const a = 1;', '', 'const 🎉 = 2;']);

const range = (from: [number, number], to: [number, number]) => ({
  start: { line: from[0], character: from[1] },
  end: { line: to[0], character: to[1] },
});

describe('language text', () => {
  it('knows the files a TypeScript server looks at', () => {
    expect(
      ['a.ts', 'a.d.mts', 'a.cts', 'a.TSX', 'a.js', 'a.cjs', 'a.jsx'].map(languageIdFor),
    ).toEqual([
      'typescript',
      'typescript',
      'typescript',
      'typescriptreact',
      'javascript',
      'javascript',
      'javascriptreact',
    ]);
    expect(['a.md', 'a.html', 'a.json', 'ts', 'a.tsbuildinfo'].map(languageIdFor)).toEqual(
      new Array(5).fill(null),
    );
  });

  it('counts positions from zero and keeps them inside the text', () => {
    expect(positionAt(text, 0)).toEqual({ line: 0, character: 0 });
    expect(positionAt(text, 13)).toEqual({ line: 1, character: 0 });
    expect(offsetAt(text, { line: 2, character: 6 })).toBe(20);
    expect(offsetAt(text, { line: 0, character: 99 })).toBe(12);
    expect(offsetAt(text, { line: 9, character: 0 })).toBe(text.length);
  });

  it('keeps only errors and gives them to the list from line and column one', () => {
    const diagnostics = [
      { range: range([1, 0], [1, 0]), message: 'Vacía', code: 1005, severity: 1 },
      { range: range([0, 6], [0, 7]), message: 'Sin usar', code: 6133, severity: 4 },
      { range: range([2, 6], [2, 8]), message: 'Mal\n  detalle', code: 2322 },
    ];

    const problems = toProblems(text, diagnostics, 'TS');

    expect(problems).toEqual([
      { from: 13, to: 13, code: 'TS1005', message: 'Vacía', severity: 'error' },
      { from: 20, to: 22, code: 'TS2322', message: 'Mal\n  detalle', severity: 'error' },
    ]);
    expect(toCodeErrors('/code/a.ts', text, problems, 'typescript')[1]).toEqual({
      path: '/code/a.ts',
      line: 3,
      column: 7,
      code: 'TS2322',
      message: 'Mal\n  detalle',
      severity: 'error',
      source: 'typescript',
    });
    expect(toProblems(text, [{ range: range([0, 0], [0, 1]), message: 'Raro', code: 7 }])[0].code).toBe('7');
  });

  it('gives the Angular codes of a template as NG and the rest as they are', () => {
    const at = range([0, 0], [0, 1]);
    const diagnostics = [-998002, 2339].map((code) => ({ range: at, message: 'Mal', code }));

    expect(toProblems(text, diagnostics, 'TS').map(({ code }) => code)).toEqual([
      'NG8002',
      'TS2339',
    ]);
  });

  it('keeps the warnings only when they are asked for, and never hints', () => {
    const at = range([0, 0], [0, 1]);
    const diagnostics = [1, 2, 4].map((severity) => ({ range: at, message: `${severity}`, severity }));

    expect(toProblems(text, diagnostics).map(({ message }) => message)).toEqual(['1']);
    expect(toProblems(text, diagnostics, '', true).map(({ severity }) => severity)).toEqual([
      'error',
      'warning',
    ]);
  });

  it('describes a change as one range that never cuts an emoji in half', () => {
    expect(contentChange(text, Text.of(['const a = 12;', '', 'const 🎉 = 2;']))).toEqual({
      range: range([0, 11], [0, 11]),
      text: '2',
    });
    expect(contentChange(Text.of(['a😀b']), Text.of(['a😁b']))).toEqual({
      range: range([0, 1], [0, 3]),
      text: '😁',
    });
    expect(contentChange(Text.of(['a', 'b']), Text.of(['ab']))).toEqual({
      range: range([0, 1], [1, 0]),
      text: '',
    });
  });

  it('keeps the code and data of a web error instead of its message', () => {
    const problem = { code: 'unclosedTag', tag: 'span' };
    const found = toProblems(text, [{ range: range([0, 0], [0, 5]), message: 'unclosedTag', data: problem }]);

    expect(found[0]).toMatchObject({ message: '', problem });
    expect(toCodeErrors('/a.html', text, found, 'web')[0]).toMatchObject({ message: '', problem });
  });
});
