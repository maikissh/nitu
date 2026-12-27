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
    const problems = toProblems(text, [
      { range: range([1, 0], [1, 0]), message: 'Vacía', code: 1005, severity: 1 },
      { range: range([0, 6], [0, 7]), message: 'Sin usar', code: 6133, severity: 4 },
      { range: range([2, 6], [2, 8]), message: 'Mal\n  detalle', code: 2322 },
    ]);

    expect(problems).toEqual([
      { from: 13, to: 13, code: 'TS1005', message: 'Vacía' },
      { from: 20, to: 22, code: 'TS2322', message: 'Mal\n  detalle' },
    ]);
    expect(toCodeErrors('/code/a.ts', text, problems)[1]).toEqual({
      path: '/code/a.ts',
      line: 3,
      column: 7,
      code: 'TS2322',
      message: 'Mal\n  detalle',
    });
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
});
