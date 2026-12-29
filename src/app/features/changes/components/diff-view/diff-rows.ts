import { DiffLine, changeBlocks, foldedRanges } from '../../../../data/files/git/diff-text';
import { texts } from '../../../../texts/texts';

export interface DiffRow {
  key: string;
  text: string;
  line: DiffLine | null;
  keys: readonly string[];
}

export interface RowChange {
  from: number;
  to: number;
  insert: string[];
}

export function lineKeys(lines: readonly DiffLine[]): string[] {
  let before = 0;
  const added = new Map<string, number>();
  return lines.map((line) => {
    if (line.before !== null) {
      before = line.before;
      return JSON.stringify([line.before, line.text]);
    }
    const same = JSON.stringify([before, line.text]);
    const occurrence = added.get(same) ?? 0;
    added.set(same, occurrence + 1);
    return JSON.stringify([before, line.text, occurrence]);
  });
}

export function buildDiffRows(
  lines: readonly DiffLine[],
  expanded: ReadonlySet<string>,
): DiffRow[] {
  const keys = lineKeys(lines);
  const rows: DiffRow[] = [];
  const show = (from: number, to: number) => {
    for (let index = from; index < to; index++) {
      const line = lines[index];
      rows.push({ key: keys[index], text: line.text, line, keys: [keys[index]] });
    }
  };
  let next = 0;
  for (const { from, to } of foldedRanges(lines)) {
    const folded = keys.slice(from, to);
    if (folded.some((key) => expanded.has(key))) {
      continue;
    }
    show(next, from);
    const text = texts().changes.unchangedLines(to - from);
    rows.push({ key: `fold ${folded[0]} ${folded.length}`, text, line: null, keys: folded });
    next = to;
  }
  show(next, lines.length);
  return rows;
}

export function rowChanges(before: readonly DiffRow[], after: readonly DiffRow[]): RowChange[] {
  const identity = (row: DiffRow) => JSON.stringify([row.key, row.text]);
  const found = new Map(after.map((row, index) => [identity(row), index]));
  const starts = [0];
  for (const row of before) {
    starts.push(starts.at(-1)! + row.text.length + 1);
  }
  const end = Math.max(starts.at(-1)! - 1, 0);
  const changes: RowChange[] = [];
  let kept = -1;
  let keptAfter = -1;
  const replace = (next: number, nextAfter: number) => {
    const insert = after.slice(keptAfter + 1, nextAfter).map((row) => row.text);
    if (next === kept + 1 && insert.length === 0) {
      return;
    }
    if (nextAfter < after.length) {
      changes.push({ from: starts[kept + 1], to: starts[next], insert: [...insert, ''] });
    } else if (kept < 0) {
      changes.push({ from: 0, to: end, insert: insert.length ? insert : [''] });
    } else {
      changes.push({ from: starts[kept + 1] - 1, to: end, insert: ['', ...insert] });
    }
  };
  before.forEach((row, index) => {
    const at = found.get(identity(row));
    if (at !== undefined && at > keptAfter) {
      replace(index, at);
      kept = index;
      keptAfter = at;
    }
  });
  replace(before.length, after.length);
  return changes;
}

export function passageRows(
  rows: readonly DiffRow[],
  first: number,
  last: number,
  marked: boolean,
): DiffRow[] {
  const selected = rows.slice(first, last + 1);
  if (marked && selected.some((row) => row.line)) {
    return selected;
  }
  const blocks = changeBlocks(rows.map((row) => ({ type: row.line?.type ?? 'same' })));
  const distance = ({ from, to }: { from: number; to: number }) =>
    Math.max(from - first, first - (to - 1), 0);
  const [nearest] = blocks.sort((one, other) => distance(one) - distance(other));
  return nearest ? rows.slice(nearest.from, nearest.to) : [];
}
