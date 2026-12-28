import { Text } from '@codemirror/state';

import { DiffLine } from '../../../../data/files/git/diff-text';
import { DiffRow, buildDiffRows, lineKeys, passageRows, rowChanges } from './diff-rows';

function lines(...marked: string[]): DiffLine[] {
  let before = 1;
  let now = 1;
  return marked.map((line) => {
    const text = line.slice(1);
    if (line.startsWith('+')) {
      return { type: 'added', before: null, now: now++, text };
    }
    if (line.startsWith('-')) {
      return { type: 'removed', before: before++, now: null, text };
    }
    return { type: 'same', before: before++, now: now++, text };
  });
}

const context = (count: number, from = 1) =>
  Array.from({ length: count }, (_, index) => ` line ${from + index}`);

const texts = (rows: readonly DiffRow[]) => rows.map((row) => row.text);

function applied(before: DiffRow[], after: DiffRow[]): string[] {
  let doc = texts(before).join('\n');
  for (const { from, to, insert } of rowChanges(before, after).reverse()) {
    doc = doc.slice(0, from) + insert.join('\n') + doc.slice(to);
  }
  return Text.of(doc.split('\n')).toJSON();
}

describe('buildDiffRows', () => {
  const changed = lines(...context(10), '+new', ...context(3, 11));

  it('folds what is far from a change and counts it', () => {
    expect(texts(buildDiffRows(changed, new Set()))).toEqual([
      '7 líneas sin cambios',
      'line 8',
      'line 9',
      'line 10',
      'new',
      'line 11',
      'line 12',
      'line 13',
    ]);
  });

  it('shows a fold that has any of its lines expanded', () => {
    const rows = buildDiffRows(changed, new Set([lineKeys(changed)[2]]));

    expect(rows).toHaveLength(14);
  });

  it('gives every line its own key, also when they repeat', () => {
    const keys = lineKeys(lines(' a', '+x', '+x', '-a', ' a'));

    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe('rowChanges', () => {
  const rows = (...marked: string[]) => buildDiffRows(lines(...marked), new Set());

  it.each([
    [[' a', ' b'], [' a', '+x', ' b']],
    [[' a', '+x', ' b'], [' a', ' b']],
    [[' a'], ['+x', ' a', '+y']],
    [['+x', ' a', '+y'], [' a']],
    [[' a', ' b'], ['+c', '+d']],
    [['+c'], []],
    [[], ['+c', '+d']],
    [[' a', ' b', ' c'], ['-a', '+z', ' b', ' c', '+w']],
  ])('turns %j into %j', (before, after) => {
    const next = rows(...after);

    expect(applied(rows(...before), next)).toEqual(next.length ? texts(next) : ['']);
  });

  it('leaves alone the lines that stay', () => {
    expect(rowChanges(rows('+z', ' a'), rows('+z', ' a'))).toEqual([]);
    expect(rowChanges(rows('+z', ' a', ' b'), rows('+z', ' a', '+x', ' b'))).toEqual([
      { from: 4, to: 4, insert: ['x', ''] },
    ]);
  });
});

describe('passageRows', () => {
  const rows = buildDiffRows(
    lines(...context(10), '-old', '+new', ...context(9, 12), '+last'),
    new Set(),
  );
  const at = (text: string) => rows.findIndex((row) => row.text === text);

  it('gives what is marked, folds included', () => {
    expect(texts(passageRows(rows, at('line 14'), at('line 19'), true))).toEqual([
      'line 14',
      '3 líneas sin cambios',
      'line 18',
      'line 19',
    ]);
  });

  it('gives the change of the cursor, or the nearest one', () => {
    expect(texts(passageRows(rows, at('new'), at('new'), false))).toEqual(['old', 'new']);
    expect(texts(passageRows(rows, 0, 0, false))).toEqual(['old', 'new']);
    expect(texts(passageRows(rows, at('line 19'), at('line 19'), false))).toEqual(['last']);
  });

  it('takes the nearest change when only a fold is marked', () => {
    expect(texts(passageRows(rows, 0, 0, true))).toEqual(['old', 'new']);
    expect(passageRows(buildDiffRows(lines(' a'), new Set()), 0, 0, false)).toEqual([]);
  });
});
