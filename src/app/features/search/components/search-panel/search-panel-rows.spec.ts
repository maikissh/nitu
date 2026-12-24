import { TextMatch } from '../../../../data/models';
import { buildFileRows, buildTextRows } from './search-panel-rows';

function match(path: string, line: number, preview: string, previewStart: number): TextMatch {
  return { path, line, column: previewStart, length: 3, preview, previewStart };
}

describe('buildFileRows', () => {
  it('splits the name from the folder and marks what matches', () => {
    const [row] = buildFileRows([{ path: 'src/app/login.ts', positions: [0, 8, 9] }]);

    expect(row).toEqual({
      kind: 'file',
      id: 'src/app/login.ts',
      option: 0,
      name: [
        { text: 'lo', matched: true },
        { text: 'gin.ts', matched: false },
      ],
      folder: [
        { text: 's', matched: true },
        { text: 'rc/app', matched: false },
      ],
    });
  });

  it('splits Windows paths', () => {
    const [row] = buildFileRows([{ path: 'src\\a.ts', positions: [] }]);

    expect(row).toMatchObject({
      name: [{ text: 'a.ts', matched: false }],
      folder: [{ text: 'src', matched: false }],
    });
  });

  it('has no folder for a file at the root', () => {
    expect(buildFileRows([{ path: 'a.ts', positions: [] }])[0]).toMatchObject({ folder: [] });
  });
});

describe('buildTextRows', () => {
  it('puts one header before the lines of each file', () => {
    const rows = buildTextRows([
      match('a.ts', 1, 'uno', 0),
      match('a.ts', 4, 'uno', 0),
      match('b.ts', 2, 'uno', 0),
    ]);

    expect(rows.map((row) => row.kind)).toEqual(['header', 'line', 'line', 'header', 'line']);
    expect(rows.flatMap((row) => (row.kind === 'header' ? [] : [row.option]))).toEqual([0, 1, 2]);
  });

  it('marks the match and drops the indentation before it', () => {
    const [, row] = buildTextRows([match('a.ts', 1, '    const foo = 1', 10)]);

    expect(row).toMatchObject({
      preview: [
        { text: 'const ', matched: false },
        { text: 'foo', matched: true },
        { text: ' = 1', matched: false },
      ],
    });
  });

  it('gives nothing without matches', () => {
    expect(buildTextRows([])).toEqual([]);
  });
});
