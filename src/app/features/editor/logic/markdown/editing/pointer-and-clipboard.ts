import { Selection } from '@milkdown/kit/prose/state';
import { EditorView } from '@milkdown/kit/prose/view';

import { readClipboard } from '../../../../../data/files/contents/clipboard';
import { SpelledWord, spelledWordAt } from '../spelling/spelled-words';

export function cursorPlace(view: EditorView): { x: number; y: number } {
  const { left, bottom } = view.coordsAtPos(view.state.selection.head);
  return { x: left, y: bottom };
}

export function moveCursorOutOfSelection(view: EditorView, x: number, y: number): void {
  const found = view.posAtCoords({ left: x, top: y });
  if (!found) {
    return;
  }
  const { doc, selection } = view.state;
  const marked =
    !selection.empty &&
    selection.ranges.some(({ $from, $to }) => found.pos >= $from.pos && found.pos <= $to.pos);
  if (!marked) {
    view.dispatch(view.state.tr.setSelection(Selection.near(doc.resolve(found.pos))));
  }
}

interface Point {
  x: number;
  y: number;
}

export function wordUnder(view: EditorView, point?: Point): SpelledWord | null {
  if (!point) {
    return spelledWordAt(view.state.doc, view.state.selection.head);
  }
  const found = view.posAtCoords({ left: point.x, top: point.y });
  const word = found ? spelledWordAt(view.state.doc, found.pos) : null;
  return word && covers(view, word, point) ? word : null;
}

function covers(view: EditorView, { from, to }: SpelledWord, { x, y }: Point): boolean {
  const start = view.domAtPos(from);
  const end = view.domAtPos(to);
  const range = view.dom.ownerDocument.createRange();
  range.setStart(start.node, start.offset);
  range.setEnd(end.node, end.offset);
  return Array.from(range.getClientRects()).some(
    ({ left, right, top, bottom }) => x >= left && x <= right && y >= top && y <= bottom,
  );
}

export function takeSelection(view: EditorView, action: 'cut' | 'copy'): void {
  if (!view.state.selection.empty) {
    view.dom.ownerDocument.execCommand(action);
  }
}

export async function pasteClipboard(view: EditorView): Promise<void> {
  const { html, text } = await readClipboard();
  if (view.isDestroyed) {
    return;
  }
  const intoCode = view.state.selection.$from.parent.type.spec.code;
  if (html && !(intoCode && text)) {
    view.pasteHTML(html);
  } else if (text) {
    view.pasteText(text);
  }
}
