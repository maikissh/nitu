import { Language } from '@codemirror/language';
import { classHighlighter, highlightTree } from '@lezer/highlight';

import { DiffLine } from '../../../../data/files/git/diff-text';

export interface Mark {
  from: number;
  to: number;
  classes: string;
}

export function highlightDiff(lines: readonly DiffLine[], language: Language | null): Mark[][] {
  const marks: Mark[][] = lines.map(() => []);
  if (!language) {
    return marks;
  }
  for (const side of ['before', 'now'] as const) {
    if (side === 'before' && !lines.some((line) => line.type === 'removed')) {
      continue;
    }
    const indexes = lines.flatMap((line, index) => (line[side] === null ? [] : [index]));
    const starts = [0];
    for (const index of indexes) {
      starts.push(starts.at(-1)! + lines[index].text.length + 1);
    }
    const text = indexes.map((index) => lines[index].text).join('\n');
    let at = 0;
    highlightTree(language.parser.parse(text), classHighlighter, (from, to, classes) => {
      while (starts[at + 1] <= from) {
        at++;
      }
      for (let row = at; row < indexes.length && starts[row] < to; row++) {
        const index = indexes[row];
        const start = Math.max(from - starts[row], 0);
        const end = Math.min(to - starts[row], lines[index].text.length);
        if (start < end && (side === 'now' || lines[index].type === 'removed')) {
          marks[index].push({ from: start, to: end, classes });
        }
      }
    });
  }
  return marks;
}
