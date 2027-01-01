import { EditorState } from '@codemirror/state';

import { Passage } from '../../../../../data/terminals/agents/agent-message';

export function selectedPassage({ doc, selection }: EditorState): Passage {
  const { from, to, empty } = selection.main;
  if (empty) {
    const line = doc.lineAt(from);
    return { firstLine: line.number, lastLine: line.number, text: line.text };
  }
  const end = doc.lineAt(to).from === to ? to - 1 : to;
  return {
    firstLine: doc.lineAt(from).number,
    lastLine: doc.lineAt(end).number,
    text: doc.sliceString(from, end),
  };
}
