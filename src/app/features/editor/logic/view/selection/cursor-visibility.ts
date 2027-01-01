import { EditorView } from '@codemirror/view';

export const revealBeforeTyping = EditorView.domEventHandlers({
  keydown(event, view) {
    if (event.ctrlKey || event.metaKey) {
      return false;
    }
    const writes = event.key.length === 1 || event.key === 'Dead' || event.key === 'Process';
    const direction = verticalDirection(event.key);
    if (writes || direction) {
      revealCursor(view);
    }
    if (direction && event.key.startsWith('Page')) {
      renderPageTarget(view, direction);
    }
    return false;
  },
  beforeinput(_event, view) {
    revealCursor(view);
    return false;
  },
  compositionstart(_event, view) {
    revealCursor(view);
    return false;
  },
});

export function verticalDirection(key: string): 1 | -1 | null {
  if (key === 'ArrowUp' || key === 'PageUp') {
    return -1;
  }
  return key === 'ArrowDown' || key === 'PageDown' ? 1 : null;
}

function renderPageTarget(view: EditorView, direction: 1 | -1): void {
  const line = view.lineBlockAt(view.state.selection.main.head);
  const target = view.lineBlockAtHeight(line.top + direction * view.scrollDOM.clientHeight);
  view.dispatch({ effects: EditorView.scrollIntoView(target.from) });
  view.coordsAtPos(target.from);
}

function revealCursor(view: EditorView): void {
  const { head } = view.state.selection.main;
  const line = view.lineBlockAt(head);
  const { scrollTop, clientHeight } = view.scrollDOM;
  if (line.bottom < scrollTop || line.top > scrollTop + clientHeight) {
    view.dispatch({ effects: EditorView.scrollIntoView(head, { y: 'center' }) });
    view.coordsAtPos(head);
  }
}
