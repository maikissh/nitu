import { EditorSelection, EditorState } from '@codemirror/state';

import { selectedPassage } from './selected-passage';

const passage = (anchor: number, head = anchor) =>
  selectedPassage(
    EditorState.create({ doc: 'one\ntwo\nthree', selection: EditorSelection.single(anchor, head) }),
  );

describe('selectedPassage', () => {
  it('takes the line of the cursor without a selection', () => {
    expect(passage(5)).toEqual({ firstLine: 2, lastLine: 2, text: 'two' });
  });

  it('takes the selected text, in any direction', () => {
    expect(passage(9, 1)).toEqual({ firstLine: 1, lastLine: 3, text: 'ne\ntwo\nt' });
  });

  it('does not count a line selected only up to its start', () => {
    expect(passage(0, 8)).toEqual({ firstLine: 1, lastLine: 2, text: 'one\ntwo' });
  });
});
