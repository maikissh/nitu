import { Plugin } from '@milkdown/kit/prose/state';
import { EditorView } from '@milkdown/kit/prose/view';

const NAME = 'nt-text-selection';
const OWN_PAINT = 'markdown-text-selection';

export function textSelectionPlugin(): Plugin {
  return new Plugin({
    view: (editor) => {
      if (!globalThis.CSS?.highlights) {
        return {};
      }
      const painted = CSS.highlights.get(NAME) ?? new Highlight();
      CSS.highlights.set(NAME, painted);
      editor.dom.classList.add(OWN_PAINT);
      let range: Range | null = null;
      const paint = (view: EditorView) => {
        if (range) {
          painted.delete(range);
        }
        range = selectedRange(view);
        if (range) {
          painted.add(range);
        }
      };
      paint(editor);
      return {
        update: paint,
        destroy: () => {
          if (range) {
            painted.delete(range);
          }
        },
      };
    },
  });
}

function selectedRange(view: EditorView): Range | null {
  const { from, to, empty } = view.state.selection;
  if (empty) {
    return null;
  }
  const start = view.domAtPos(from);
  const end = view.domAtPos(to);
  const range = view.dom.ownerDocument.createRange();
  range.setStart(start.node, start.offset);
  range.setEnd(end.node, end.offset);
  return range;
}
