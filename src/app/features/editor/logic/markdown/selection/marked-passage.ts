import { Passage, UnplacedPassage } from '../../../../../data/terminals/agents/agent-message';

export interface BlockRange {
  from: number;
  to: number;
}

export interface MarkedBlocks {
  source: string;
  ranges: readonly BlockRange[] | null;
  text: string;
}

export function markedPassage(
  head: string,
  { source, ranges, text }: MarkedBlocks,
): Passage | UnplacedPassage {
  if (!ranges?.length) {
    return { text };
  }
  const { from } = ranges[0];
  const written = source.slice(from, ranges.at(-1)!.to).trimEnd();
  const firstLine = lineBreaks(head) + lineBreaks(source.slice(0, from)) + 1;
  return { firstLine, lastLine: firstLine + lineBreaks(written), text: written };
}

function lineBreaks(text: string): number {
  return text.split('\n').length - 1;
}
