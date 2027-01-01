export interface TextChange {
  from: number;
  to: number;
  insert: string;
}

interface Hunk {
  fromBefore: number;
  toBefore: number;
  fromAfter: number;
  toAfter: number;
}

const MAX_LINE_EDITS = 1000;

export function findTextChange(before: string, after: string): TextChange {
  const max = Math.min(before.length, after.length);
  let start = 0;
  while (start < max && before[start] === after[start]) {
    start += 1;
  }
  let end = 0;
  while (end < max - start && before[before.length - 1 - end] === after[after.length - 1 - end]) {
    end += 1;
  }
  return { from: start, to: before.length - end, insert: after.slice(start, after.length - end) };
}

export function findLineChanges(
  before: string,
  after: string,
  maxEdits = MAX_LINE_EDITS,
): TextChange[] {
  if (before === after) {
    return [];
  }
  const oldLines = before.split('\n');
  const newLines = after.split('\n');
  let line = 0;
  let offset = 0;
  const startOf = (target: number): number => {
    for (; line < target; line += 1) {
      offset += oldLines[line].length + 1;
    }
    return offset;
  };
  return diffLines(oldLines, newLines, maxEdits).map((hunk) => {
    const from = startOf(hunk.fromBefore);
    const next = startOf(hunk.toBefore);
    const added = newLines.slice(hunk.fromAfter, hunk.toAfter).join('\n');
    const atEnd = hunk.toBefore === oldLines.length;
    if (hunk.fromBefore === hunk.toBefore) {
      return atEnd
        ? { from: before.length, to: before.length, insert: `\n${added}` }
        : { from, to: from, insert: `${added}\n` };
    }
    if (hunk.fromAfter === hunk.toAfter) {
      return atEnd
        ? { from: from - 1, to: before.length, insert: '' }
        : { from, to: next, insert: '' };
    }
    return { from, to: next - 1, insert: added };
  });
}

export function trimChange(before: string, { from, to, insert }: TextChange): TextChange {
  const inner = findTextChange(before.slice(from, to), insert);
  return { from: from + inner.from, to: from + inner.to, insert: inner.insert };
}

function diffLines(before: string[], after: string[], maxEdits: number): Hunk[] {
  const shortest = Math.min(before.length, after.length);
  let start = 0;
  while (start < shortest && before[start] === after[start]) {
    start += 1;
  }
  let end = 0;
  while (end < shortest - start && before[before.length - 1 - end] === after[after.length - 1 - end]) {
    end += 1;
  }
  const width = before.length - start - end;
  const height = after.length - start - end;
  const max = Math.min(width + height, maxEdits);
  const middle = max + 1;
  const reached = new Int32Array(2 * max + 3);
  const trace: Int32Array[] = [];
  for (let edits = 0; edits <= max; edits += 1) {
    trace.push(reached.slice(middle - edits - 1, middle + edits + 2));
    for (let k = -edits; k <= edits; k += 2) {
      const down = k === -edits || (k !== edits && reached[middle + k - 1] < reached[middle + k + 1]);
      let x = down ? reached[middle + k + 1] : reached[middle + k - 1] + 1;
      while (x < width && x - k < height && before[start + x] === after[start + x - k]) {
        x += 1;
      }
      reached[middle + k] = x;
      if (x >= width && x - k >= height) {
        return backtrack(trace, width, height, start);
      }
    }
  }
  return [
    { fromBefore: start, toBefore: start + width, fromAfter: start, toAfter: start + height },
  ];
}

function backtrack(trace: Int32Array[], width: number, height: number, start: number): Hunk[] {
  const hunks: Hunk[] = [];
  let x = width;
  let y = height;
  for (let edits = trace.length - 1; edits > 0; edits -= 1) {
    const reached = (k: number) => trace[edits][k + edits + 1];
    const k = x - y;
    const down = k === -edits || (k !== edits && reached(k - 1) < reached(k + 1));
    const previous = down ? k + 1 : k - 1;
    x = reached(previous);
    y = x - previous;
    const hunk = {
      fromBefore: start + x,
      toBefore: start + x + (down ? 0 : 1),
      fromAfter: start + y,
      toAfter: start + y + (down ? 1 : 0),
    };
    const next = hunks[0];
    if (next && next.fromBefore === hunk.toBefore && next.fromAfter === hunk.toAfter) {
      next.fromBefore = hunk.fromBefore;
      next.fromAfter = hunk.fromAfter;
    } else {
      hunks.unshift(hunk);
    }
  }
  return hunks;
}
