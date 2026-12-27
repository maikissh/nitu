export type DiffLineType = 'same' | 'added' | 'removed';

export interface DiffLine {
  type: DiffLineType;
  before: number | null;
  now: number | null;
  text: string;
}

export interface LineRange {
  from: number;
  to: number;
}

export const CONTEXT_LINES = 3;

const MIN_FOLDED_LINES = 2;
const HUNK = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/;

export function parseDiff(text: string): DiffLine[] {
  const lines: DiffLine[] = [];
  let before = 0;
  let now = 0;
  let beforeLeft = 0;
  let nowLeft = 0;
  for (const raw of text.split('\n')) {
    if (beforeLeft === 0 && nowLeft === 0) {
      const hunk = HUNK.exec(raw);
      if (hunk) {
        before = Number(hunk[1]);
        beforeLeft = Number(hunk[2] ?? 1);
        now = Number(hunk[3]);
        nowLeft = Number(hunk[4] ?? 1);
      }
      continue;
    }
    if (raw.startsWith('\\')) {
      continue;
    }
    const content = raw.slice(1).replace(/\r$/, '');
    if (raw.startsWith('+')) {
      lines.push({ type: 'added', before: null, now: now++, text: content });
      nowLeft--;
    } else if (raw.startsWith('-')) {
      lines.push({ type: 'removed', before: before++, now: null, text: content });
      beforeLeft--;
    } else {
      lines.push({ type: 'same', before: before++, now: now++, text: content });
      beforeLeft--;
      nowLeft--;
    }
  }
  return lines;
}

export function changeBlocks(lines: readonly { type: DiffLineType }[]): LineRange[] {
  const blocks: LineRange[] = [];
  lines.forEach(({ type }, index) => {
    if (type === 'same') {
      return;
    }
    const last = blocks.at(-1);
    if (last?.to === index) {
      last.to = index + 1;
    } else {
      blocks.push({ from: index, to: index + 1 });
    }
  });
  return blocks;
}

export function foldedRanges(lines: readonly DiffLine[]): LineRange[] {
  const blocks = changeBlocks(lines);
  const starts = [0, ...blocks.map((block) => block.to + CONTEXT_LINES)];
  const ends = [...blocks.map((block) => block.from - CONTEXT_LINES), lines.length];
  return starts
    .map((from, index) => ({ from, to: ends[index] }))
    .filter(({ from, to }) => to - from >= MIN_FOLDED_LINES);
}
