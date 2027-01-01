import { Text } from '@codemirror/state';

import { revealOffset } from './editor-reveal';

describe('revealOffset', () => {
  const doc = Text.of(['uno', 'dos tres', 'fin']);

  it('points at the column of the line', () => {
    expect(revealOffset(doc, { line: 2, column: 4 })).toBe(8);
  });

  it('stops at the end of a line that got shorter', () => {
    expect(revealOffset(doc, { line: 1, column: 40 })).toBe(3);
  });

  it('goes to the start of the last line when the line no longer exists', () => {
    expect(revealOffset(doc, { line: 9, column: 2 })).toBe(13);
  });

  it('handles an empty document', () => {
    expect(revealOffset(Text.of(['']), { line: 5, column: 5 })).toBe(0);
  });
});
