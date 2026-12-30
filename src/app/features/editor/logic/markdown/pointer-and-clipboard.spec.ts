import { Schema } from '@milkdown/kit/prose/model';
import { EditorState, TextSelection } from '@milkdown/kit/prose/state';
import { EditorView } from '@milkdown/kit/prose/view';

import { moveCursorOutOfSelection } from './pointer-and-clipboard';

const schema = new Schema({
  nodes: {
    doc: { content: 'paragraph+' },
    paragraph: { content: 'text*' },
    text: {},
  },
});

function clickedAt(pos: number | null, from: number, to: number) {
  const doc = schema.node('doc', null, [schema.node('paragraph', null, [schema.text('una linea')])]);
  let state = EditorState.create({ doc, selection: TextSelection.create(doc, from, to) });
  const view = {
    get state() {
      return state;
    },
    posAtCoords: () => (pos === null ? null : { pos, inside: 0 }),
    dispatch: (transaction: EditorState['tr']) => {
      state = state.apply(transaction);
    },
  } as unknown as EditorView;
  moveCursorOutOfSelection(view, 0, 0);
  return [state.selection.from, state.selection.to];
}

describe('moveCursorOutOfSelection', () => {
  it('keeps the selection when the click is on it', () => {
    expect(clickedAt(3, 2, 5)).toEqual([2, 5]);
  });

  it('takes the cursor to a click outside the selection', () => {
    expect(clickedAt(8, 2, 5)).toEqual([8, 8]);
  });

  it('takes the cursor to the click with nothing marked', () => {
    expect(clickedAt(8, 2, 2)).toEqual([8, 8]);
  });

  it('leaves everything as it was away from the text', () => {
    expect(clickedAt(null, 2, 5)).toEqual([2, 5]);
  });
});
