import { javascriptLanguage } from '@codemirror/lang-javascript';

import { parseDiff } from '../../../../data/files/git/diff-text';
import { highlightDiff } from './diff-highlight';

describe('highlightDiff', () => {
  const lines = parseDiff('@@ -1,2 +1,2 @@\n-/* old\n+const a = 1;\n  done\n');
  const classes = (index: number) =>
    highlightDiff(lines, javascriptLanguage)[index].map((mark) => mark.classes);

  it('colours each line as part of its own version of the file', () => {
    expect(classes(0)).toContain('tok-comment');
    expect(classes(1)).toContain('tok-keyword');
    expect(classes(2)).not.toContain('tok-comment');
  });

  it('gives no marks without a language', () => {
    expect(highlightDiff(lines, null)).toEqual([[], [], []]);
  });
});
