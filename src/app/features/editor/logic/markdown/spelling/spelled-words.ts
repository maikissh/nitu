import { Mark, Node } from '@milkdown/kit/prose/model';

export interface SpelledWord {
  text: string;
  from: number;
  to: number;
}

const SKIPPED = '\uFFFC';
const CHUNK = /\S+/g;
const ADDRESS = /[/\\@]|[\p{L}\p{N}_]\.[\p{L}\p{N}_]|(^|[([{"'\p{Pi}])\.[\p{L}\p{N}_]/u;
const WORD = /[\p{L}\p{M}\p{N}_\uFFFC]+(?:['’-][\p{L}\p{M}\p{N}_\uFFFC]+)*/gu;
const NOT_PROSE = /[\p{N}_\uFFFC]/u;
const INNER_CAPITAL = /[^'’-]\p{Lu}/u;

export function spelledWords(doc: Node, from = 0, to = doc.content.size): SpelledWord[] {
  const words: SpelledWord[] = [];
  doc.nodesBetween(from, to, (node, position) => {
    if (!node.isTextblock) {
      return true;
    }
    if (!node.type.spec.code) {
      words.push(...wordsOfBlock(node, position + 1));
    }
    return false;
  });
  return words;
}

export function spelledWordAt(doc: Node, position: number): SpelledWord | null {
  const found = spelledWords(doc, position, position).find(
    ({ from, to }) => from <= position && position <= to,
  );
  return found ?? null;
}

function wordsOfBlock(block: Node, start: number): SpelledWord[] {
  const words: SpelledWord[] = [];
  for (const chunk of proseOf(block).matchAll(CHUNK)) {
    if (ADDRESS.test(chunk[0])) {
      continue;
    }
    for (const found of chunk[0].matchAll(WORD)) {
      const [text] = found;
      if (!NOT_PROSE.test(text) && !INNER_CAPITAL.test(text)) {
        const from = start + chunk.index + found.index;
        words.push({ text, from, to: from + text.length });
      }
    }
  }
  return words;
}

function proseOf(block: Node): string {
  return block.content.content
    .map((child) => {
      if (!child.isText) {
        return ' '.repeat(child.nodeSize);
      }
      return child.marks.some(isSkipped) ? SKIPPED.repeat(child.nodeSize) : child.text!;
    })
    .join('');
}

function isSkipped({ type }: Mark): boolean {
  return Boolean(type.spec.code) || type.name === 'link';
}
