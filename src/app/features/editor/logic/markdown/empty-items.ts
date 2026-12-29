const EMPTY_ITEM = /^([ \t]*(?:>[ \t]*)*(?:[-*+]|\d{1,9}[.)])) <br \/>[ \t]*$/;
const ITEM = /^[ \t]*(?:>[ \t]*)*(?:[-*+]|\d{1,9}[.)])(?:[ \t]|$)/;
const FENCE = /^[ \t>]*(`{3,}|~{3,})/;

export function bareEmptyItems(markdown: string): string {
  const lines = markdown.split('\n');
  let fence: string | null = null;
  return lines
    .map((line, at) => {
      const mark = FENCE.exec(line)?.[1];
      if (mark) {
        if (fence === null) {
          fence = mark;
        } else if (mark.startsWith(fence)) {
          fence = null;
        }
        return line;
      }
      const marker = EMPTY_ITEM.exec(line)?.[1];
      if (fence !== null || !marker || !startsItem(lines, at) || hasMore(lines, at)) {
        return line;
      }
      return marker;
    })
    .join('\n');
}

function startsItem(lines: readonly string[], at: number): boolean {
  const previous = lines[at - 1]?.trim() ?? '';
  return previous === '' || (ITEM.test(lines[at - 1]) && indent(lines[at - 1]) >= indent(lines[at]));
}

function hasMore(lines: readonly string[], at: number): boolean {
  const next = lines.slice(at + 1).find((line) => line.trim() !== '');
  return next !== undefined && indent(next) > indent(lines[at]);
}

function indent(line: string): number {
  return line.length - line.trimStart().length;
}
