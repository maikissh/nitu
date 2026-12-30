import { Selection } from '@milkdown/kit/prose/state';
import { EditorView } from '@milkdown/kit/prose/view';

import { readClipboard } from '../../../../data/files/contents/clipboard';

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
