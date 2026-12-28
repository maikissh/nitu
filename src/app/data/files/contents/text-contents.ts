export type LineBreak = '\n' | '\r\n' | '\r';

export interface TextFormat {
  bom: boolean;
  lineBreak: LineBreak;
}

export interface TextContents {
  content: string;
  format: TextFormat;
}

const BOM = '\uFEFF';

export function parseTextContents(text: string): TextContents {
  const bom = text.startsWith(BOM);
  const body = bom ? text.slice(BOM.length) : text;
  const content = body.split(/\r\n|\r|\n/).join('\n');
  return { content, format: { bom, lineBreak: mostFrequentLineBreak(body) } };
}

export function formatTextContents(content: string, { bom, lineBreak }: TextFormat): string {
  const body = lineBreak === '\n' ? content : content.replaceAll('\n', lineBreak);
  return bom ? BOM + body : body;
}

function mostFrequentLineBreak(text: string): LineBreak {
  const counts: Record<LineBreak, number> = { '\n': 0, '\r\n': 0, '\r': 0 };
  for (const [lineBreak] of text.matchAll(/\r\n|\r|\n/g)) {
    counts[lineBreak as LineBreak] += 1;
  }
  if (counts['\r\n'] > Math.max(counts['\n'], counts['\r'])) {
    return '\r\n';
  }
  return counts['\r'] > counts['\n'] ? '\r' : '\n';
}
