import { EditorView } from '@codemirror/view';

export const releaseSelectionOnBlur = EditorView.domEventHandlers({
  blur(_event, view) {
    releaseSelection(view.contentDOM);
    return false;
  },
});

export function releaseSelection(content: HTMLElement): void {
  const { activeElement } = content.ownerDocument;
  const selection = content.ownerDocument.getSelection();
  const anchor = selection?.anchorNode;
  if (activeElement !== content && anchor && content.contains(anchor)) {
    selection.removeAllRanges();
  }
}
