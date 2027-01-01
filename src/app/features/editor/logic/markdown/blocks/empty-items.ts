import { paragraphSchema } from '@milkdown/kit/preset/commonmark';
import { $remark } from '@milkdown/kit/utils';

interface MarkdownNode {
  type: string;
  writtenBreak?: boolean;
  position?: { start: { offset?: number }; end: { offset?: number } };
  children?: MarkdownNode[];
}

const WRITTEN_BREAK = '<br />';
const ADDED_BREAK = '<br\t/>';
const EMPTY_ITEM = /^([ \t]*(?:>[ \t]*)*(?:[-*+]|\d{1,9}[.)])( \[[ xX]\])?) <br\t\/>[ \t]*(?=\r?$)/;
const EMPTY_LINE = /^[ \t]*(?:>[ \t]*)*<br\t\/>[ \t]*\r?$/;
const BLANK_LINE = /^[ \t>]*\r?$/;
const ITEM = /^[ \t]*(?:>[ \t]*)*(?:[-*+]|\d{1,9}[.)])(?:[ \t]|\r?$)/;
const FENCE = /^[ \t>]*(`{3,}|~{3,})/;

export function cleanEmptyBlocks(markdown: string): string {
  const lines = markdown.split('\n');
  const kept: string[] = [];
  let fence: string | null = null;
  for (let at = 0; at < lines.length; at++) {
    const line = lines[at];
    const mark = FENCE.exec(line)?.[1];
    if (mark) {
      if (fence === null) {
        fence = mark;
      } else if (mark.startsWith(fence)) {
        fence = null;
      }
    }
    if (fence !== null || mark) {
      kept.push(line);
    } else if (EMPTY_LINE.test(line)) {
      if (at + 2 < lines.length && separates(lines[at + 1], line)) {
        at++;
      } else if (kept.length && separates(kept[kept.length - 1], line)) {
        kept.pop();
      }
    } else {
      kept.push(bareItem(lines, at));
    }
  }
  return kept.join('\n').replaceAll(ADDED_BREAK, WRITTEN_BREAK);
}

function separates(line: string, empty: string): boolean {
  return BLANK_LINE.test(line) && quoteDepth(line) === quoteDepth(empty);
}

function quoteDepth(line: string): number {
  return /^[ \t>]*/.exec(line)![0].split('>').length - 1;
}

function bareItem(lines: readonly string[], at: number): string {
  const line = lines[at];
  const found = EMPTY_ITEM.exec(line);
  if (!found) {
    return line;
  }
  const next = lines.slice(at + 1).find((other) => other.trim() !== '');
  const hasMore = next !== undefined && indent(next) > indent(line);
  const [placeholder, marker, box] = found;
  const fits = box ? !hasMore || ITEM.test(next) : !hasMore && startsItem(lines, at);
  return fits ? marker + line.slice(placeholder.length) : line;
}

function startsItem(lines: readonly string[], at: number): boolean {
  const previous = lines[at - 1]?.trim() ?? '';
  return previous === '' || (ITEM.test(lines[at - 1]) && indent(lines[at - 1]) >= indent(lines[at]));
}

function indent(line: string): number {
  return line.length - line.trimStart().length;
}

function readWrittenBreaks(node: MarkdownNode, source: string): void {
  node.children?.forEach((child) => readWrittenBreaks(child, source));
  if (node.type !== 'paragraph' || node.children?.length || !node.position) {
    return;
  }
  const { start, end } = node.position;
  node.writtenBreak = !source.slice(start.offset, end.offset).includes(ADDED_BREAK);
}

const writtenBreakSyntax = $remark('writtenBreaks', () => () => (tree, file) => {
  readWrittenBreaks(tree as MarkdownNode, String(file.value));
});

const writtenBreakSchema = paragraphSchema.extendSchema((previous) => (ctx) => {
  const base = previous(ctx);
  return {
    ...base,
    attrs: { ...base.attrs, written: { default: false, validate: 'boolean' } },
    parseMarkdown: {
      match: base.parseMarkdown.match,
      runner: (state, node, type) => {
        if (!node['writtenBreak']) {
          base.parseMarkdown.runner(state, node, type);
          return;
        }
        state.openNode(type, { written: true });
        state.closeNode();
      },
    },
    toMarkdown: {
      match: base.toMarkdown.match,
      runner: (state, node) => {
        if (node.children.some((child) => child.type.name !== 'hardbreak')) {
          base.toMarkdown.runner(state, node);
          return;
        }
        state.openNode('paragraph');
        state.addNode('html', undefined, node.attrs['written'] ? WRITTEN_BREAK : ADDED_BREAK);
        state.closeNode();
      },
    },
  };
});

export const emptyBlocks = [writtenBreakSyntax, writtenBreakSchema].flat();
