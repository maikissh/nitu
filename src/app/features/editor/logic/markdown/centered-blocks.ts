import { Node } from '@milkdown/kit/prose/model';
import { Plugin } from '@milkdown/kit/prose/state';
import { Decoration, DecorationSet } from '@milkdown/kit/prose/view';
import { $prose } from '@milkdown/kit/utils';

interface OpenTag {
  name: string;
  centered: boolean;
  block: Block;
}

interface Block {
  from: number;
  to: number;
}

const OPENING = /^<(div|p|center)(\s[^<>]*)?>$/i;
const CLOSING = /^<\/(div|p|center)\s*>$/i;
const CENTERED = /\salign\s*=\s*(["']?)center\1(?=\s|$)/i;

export function centeredBlocks(document: Node): { tags: Block[]; blocks: Block[] } {
  const tags: Block[] = [];
  const blocks: Block[] = [];
  const open: OpenTag[] = [];
  const all: Block[] = [];
  document.forEach((node, from) => {
    const block = { from, to: from + node.nodeSize };
    all.push(block);
    const written = loneTag(node);
    const opening = OPENING.exec(written);
    if (opening) {
      const name = opening[1].toLowerCase();
      open.push({ name, centered: name === 'center' || CENTERED.test(opening[2] ?? ''), block });
      return;
    }
    const name = CLOSING.exec(written)?.[1].toLowerCase();
    if (!name || open.at(-1)?.name !== name) {
      return;
    }
    const start = open.pop()!;
    if (start.centered) {
      tags.push(start.block, block);
      blocks.push(...all.filter(({ from: at }) => at > start.block.from && at < from));
    }
  });
  const isTag = ({ from }: Block) => tags.some((tag) => tag.from === from);
  return { tags, blocks: blocks.filter((block) => !isTag(block)) };
}

function loneTag(node: Node): string {
  const only = node.childCount === 1 ? node.firstChild! : null;
  return only?.type.name === 'html' ? (only.attrs['value'] as string).trim() : '';
}

function decorate(document: Node): DecorationSet {
  const { tags, blocks } = centeredBlocks(document);
  const mark = (name: string) => ({ from, to }: Block) => Decoration.node(from, to, { class: name });
  return DecorationSet.create(document, [
    ...tags.map(mark('markdown-tag')),
    ...blocks.map(mark('markdown-centered')),
  ]);
}

export const centeredContent = $prose(
  () =>
    new Plugin<DecorationSet>({
      state: {
        init: (_, { doc }) => decorate(doc),
        apply: (transaction, current) =>
          transaction.docChanged ? decorate(transaction.doc) : current,
      },
      props: {
        decorations(state) {
          return this.getState(state);
        },
      },
    }),
);
