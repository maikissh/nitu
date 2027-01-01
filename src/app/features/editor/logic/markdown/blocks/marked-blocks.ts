import {
  documentSerializerCtx,
  editorViewCtx,
  markdownSourceKey,
  sourceParserCtx,
} from '@milkdown/kit/core';
import { Ctx } from '@milkdown/kit/ctx';
import { Node } from '@milkdown/kit/prose/model';
import { EditorState, Selection } from '@milkdown/kit/prose/state';

import { cleanEmptyBlocks } from './empty-items';
import { BlockRange, MarkedBlocks } from '../selection/marked-passage';

interface Block {
  node: Node;
  index: number;
  from: number;
  to: number;
}

export function readMarkedBlocks(ctx: Ctx): MarkedBlocks {
  const { state } = ctx.get(editorViewCtx);
  const serialize = ctx.get(documentSerializerCtx);
  const source = cleanEmptyBlocks(serialize(state.doc, markdownSourceKey.getState(state)));
  const shown = writtenBlocks(state.doc);
  const marked = markedOf(state, shown);
  const parsed = ctx.get(sourceParserCtx)(source);
  return {
    source,
    ranges: rangesOf(shown, marked, parsed.doc, parsed.source?.blocks ?? null),
    text: textOf(state, marked),
  };
}

function writtenBlocks(doc: Node): Block[] {
  const blocks: Block[] = [];
  doc.forEach((node, from, index) => {
    if (!isEmptyParagraph(node)) {
      blocks.push({ node, index, from, to: from + node.nodeSize });
    }
  });
  return blocks;
}

function isEmptyParagraph(node: Node): boolean {
  return (
    node.type.name === 'paragraph' &&
    node.content.content.every((child) => child.type.name === 'hardbreak')
  );
}

function markedOf({ doc, selection }: EditorState, blocks: readonly Block[]): Block[] {
  const { from, empty, $to } = selection;
  let end = empty ? from + 1 : selection.to;
  if (!empty && $to.parent.isTextblock && !$to.parentOffset) {
    end = Selection.findFrom(doc.resolve($to.before()), -1, true)?.to ?? end;
  }
  return blocks.filter((block) => block.from < end && block.to > from);
}

function rangesOf(
  shown: readonly Block[],
  marked: readonly Block[],
  read: Node,
  places: readonly (BlockRange | null)[] | null,
): BlockRange[] | null {
  const written = writtenBlocks(read);
  if (
    places?.length !== read.childCount ||
    written.length !== shown.length ||
    written.some((block, at) => signature(block.node) !== signature(shown[at].node))
  ) {
    return null;
  }
  const ranges = marked.map((block) => places[written[shown.indexOf(block)].index]);
  return ranges.every((range) => range !== null) ? ranges : null;
}

function signature(node: Node): string {
  if (node.isTextblock) {
    return JSON.stringify([node.type.name, node.textContent.trim()]);
  }
  return JSON.stringify([node.type.name, node.content.content.map(signature)]);
}

function textOf({ doc, selection }: EditorState, marked: readonly Block[]): string {
  const { from, to, empty } = selection;
  const start = empty ? marked[0]?.from : from;
  const end = empty ? marked[0]?.to : to;
  if (start === undefined || end === undefined) {
    return '';
  }
  return doc.textBetween(start, end, '\n', (leaf) => (leaf.type.name === 'hardbreak' ? '\n' : ''));
}
