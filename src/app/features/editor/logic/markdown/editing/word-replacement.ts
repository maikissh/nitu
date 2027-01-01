import { closeHistory } from '@milkdown/kit/prose/history';
import { Node } from '@milkdown/kit/prose/model';
import { TextSelection } from '@milkdown/kit/prose/state';
import { EditorView } from '@milkdown/kit/prose/view';

import { SpelledWord } from '../spelling/spelled-words';

export function holdsWord(doc: Node, { text, from, to }: SpelledWord): boolean {
  return to <= doc.content.size && doc.textBetween(from, to) === text;
}

export function replaceWord(view: EditorView, word: SpelledWord, replacement: string): void {
  const { state } = view;
  if (!holdsWord(state.doc, word)) {
    return;
  }
  const { text, from, to } = word;
  const shortest = Math.min(text.length, replacement.length);
  let start = 0;
  while (start < shortest && text[start] === replacement[start]) {
    start++;
  }
  let end = 0;
  while (end < shortest - start && text.at(-1 - end) === replacement.at(-1 - end)) {
    end++;
  }
  const middle = replacement.slice(start, replacement.length - end);
  const first = from + start;
  const last = to - end;
  const styled = first === last && start > 0 ? first - 1 : first;
  const change = closeHistory(state.tr);
  if (middle) {
    change.replaceWith(first, last, state.schema.text(middle, state.doc.nodeAt(styled)?.marks));
  } else {
    change.delete(first, last);
  }
  change.setSelection(TextSelection.create(change.doc, from + replacement.length));
  view.dispatch(change.scrollIntoView());
}
