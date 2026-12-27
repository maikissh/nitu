import { changeBlocks, foldedRanges, parseDiff } from './diff-text';

const HEADER = 'diff --git a/a b/a\nindex 1..2 100644\n--- a/a\n+++ b/a\n';

function patch(...hunk: string[]): string {
  return `${HEADER}${hunk.join('\n')}\n`;
}

function numbered(count: number, changed: number[]): string {
  const body = Array.from({ length: count }, (_, index) =>
    changed.includes(index + 1) ? `-old ${index + 1}\n+new ${index + 1}` : ` line ${index + 1}`,
  );
  return patch(`@@ -1,${count} +1,${count} @@`, ...body);
}

describe('parseDiff', () => {
  it('numbers each line before and now', () => {
    expect(parseDiff(patch('@@ -1,3 +1,3 @@', ' a', '-b', '+c', ' d'))).toEqual([
      { type: 'same', before: 1, now: 1, text: 'a' },
      { type: 'removed', before: 2, now: null, text: 'b' },
      { type: 'added', before: null, now: 2, text: 'c' },
      { type: 'same', before: 3, now: 3, text: 'd' },
    ]);
  });

  it('reads a new file, a deleted one and nothing', () => {
    expect(parseDiff(patch('@@ -0,0 +1,2 @@', '+a', '+b')).map((line) => line.now)).toEqual([1, 2]);
    expect(parseDiff(patch('@@ -1 +0,0 @@', '-a'))).toEqual([
      { type: 'removed', before: 1, now: null, text: 'a' },
    ]);
    expect(parseDiff('')).toEqual([]);
    expect(parseDiff(HEADER)).toEqual([]);
  });

  it('keeps lines that look like the syntax of a diff', () => {
    const lines = parseDiff(patch('@@ -1,2 +1,3 @@', ' @@ -1 +1 @@', '--- a', '+++ b', '+diff --git'));

    expect(lines.map(({ type, text }) => [type, text])).toEqual([
      ['same', '@@ -1 +1 @@'],
      ['removed', '-- a'],
      ['added', '++ b'],
      ['added', 'diff --git'],
    ]);
  });

  it('skips the mark of a missing line break and the carriage returns', () => {
    const lines = parseDiff(
      patch('@@ -1 +1 @@', '-b\r', '\\ No newline at end of file', '+c\r', '\\ No newline at end of file'),
    );

    expect(lines.map((line) => line.text)).toEqual(['b', 'c']);
  });

  it('takes an empty line of a hunk as unchanged and reads several sections', () => {
    const text = patch('@@ -1,2 +1,2 @@', '', ' a') + patch('@@ -0,0 +1 @@', '+z');

    expect(parseDiff(text).map(({ type, text }) => [type, text])).toEqual([
      ['same', ''],
      ['same', 'a'],
      ['added', 'z'],
    ]);
  });
});

describe('changeBlocks', () => {
  it('joins the lines changed in a row', () => {
    expect(changeBlocks(parseDiff(numbered(10, [2, 8])))).toEqual([
      { from: 1, to: 3 },
      { from: 8, to: 10 },
    ]);
  });
});

describe('foldedRanges', () => {
  it('leaves three lines around each change', () => {
    expect(foldedRanges(parseDiff(numbered(30, [10, 22])))).toEqual([
      { from: 0, to: 6 },
      { from: 14, to: 19 },
      { from: 27, to: 32 },
    ]);
  });

  it('does not fold a single line, a new file or a deleted one', () => {
    expect(foldedRanges(parseDiff(numbered(12, [5, 12])))).toEqual([]);
    expect(foldedRanges(parseDiff(patch('@@ -0,0 +1,2 @@', '+a', '+b')))).toEqual([]);
    expect(foldedRanges(parseDiff(patch('@@ -1,2 +0,0 @@', '-a', '-b')))).toEqual([]);
    expect(foldedRanges([])).toEqual([]);
  });
});
