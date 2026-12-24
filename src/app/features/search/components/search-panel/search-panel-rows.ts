import { FileMatch, TextMatch } from '../../../../data/models';

export interface Segment {
  text: string;
  matched: boolean;
}

export type SearchRow =
  | { kind: 'header'; id: string; path: string }
  | { kind: 'file'; id: string; option: number; name: Segment[]; folder: Segment[] }
  | { kind: 'line'; id: string; option: number; path: string; line: number; preview: Segment[] };

export function splitByPositions(
  text: string,
  positions: ReadonlySet<number>,
  from: number,
  to: number,
): Segment[] {
  const segments: Segment[] = [];
  for (let index = from; index < to; index++) {
    const matched = positions.has(index);
    const last = segments.at(-1);
    if (last?.matched === matched) {
      last.text += text[index];
    } else {
      segments.push({ text: text[index], matched });
    }
  }
  return segments;
}

export function buildFileRows(matches: readonly FileMatch[]): SearchRow[] {
  return matches.map(({ path, positions }, option) => {
    const matched = new Set(positions);
    const separator = Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\'));
    return {
      kind: 'file',
      id: path,
      option,
      name: splitByPositions(path, matched, separator + 1, path.length),
      folder: splitByPositions(path, matched, 0, Math.max(separator, 0)),
    };
  });
}

export function buildTextRows(matches: readonly TextMatch[]): SearchRow[] {
  const rows: SearchRow[] = [];
  let path: string | null = null;
  matches.forEach((match, option) => {
    if (match.path !== path) {
      path = match.path;
      rows.push({ kind: 'header', id: path, path });
    }
    rows.push({
      kind: 'line',
      id: `${path}\n${match.line}`,
      option,
      path,
      line: match.line,
      preview: splitPreview(match),
    });
  });
  return rows;
}

function splitPreview({ preview, previewStart, length }: TextMatch): Segment[] {
  const end = previewStart + length;
  return [
    { text: preview.slice(0, previewStart).trimStart(), matched: false },
    { text: preview.slice(previewStart, end), matched: true },
    { text: preview.slice(end), matched: false },
  ].filter((segment) => segment.text !== '');
}
