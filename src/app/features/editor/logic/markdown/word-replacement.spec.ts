import { history, undo } from '@milkdown/kit/prose/history';
import { Schema } from '@milkdown/kit/prose/model';
import { EditorState } from '@milkdown/kit/prose/state';
import { EditorView } from '@milkdown/kit/prose/view';

import { holdsWord, replaceWord } from './word-replacement';

const schema = new Schema({
  nodes: {
    doc: { content: 'block+' },
    paragraph: { group: 'block', content: 'text*', toDOM: () => ['p', 0] },
    text: {},
  },
  marks: { strong: { toDOM: () => ['strong', 0] }, emphasis: { toDOM: () => ['em', 0] } },
});

type Piece = [string, ('strong' | 'emphasis')?];

describe('replaceWord', () => {
  let view: EditorView;

  afterEach(() => view.destroy());

  function open(...pieces: Piece[]): EditorView {
    const content = pieces.map(([text, mark]) => schema.text(text, mark ? [schema.mark(mark)] : []));
    const doc = schema.node('doc', null, [schema.node('paragraph', null, content)]);
    view = new EditorView(document.createElement('div'), {
      state: EditorState.create({ doc, plugins: [history()] }),
    });
    return view;
  }

  const pieces = () => {
    const found: [string, string][] = [];
    view.state.doc.firstChild!.forEach((child) =>
      found.push([child.text!, child.marks.map(({ type }) => type.name).join()]),
    );
    return found;
  };
  const word = (text: string, from = 1) => ({ text, from, to: from + text.length });

  it.each(['strong', 'emphasis'] as const)('keeps the %s of the word', (mark) => {
    open(['un '], ['vurro', mark], [' aquí']);

    replaceWord(view, word('vurro', 4), 'burro');

    expect(pieces()).toEqual([['un ', ''], ['burro', mark], [' aquí', '']]);
  });

  it('keeps where the bold ends in a word that is partly bold', () => {
    open(['her', 'strong'], ['nano']);

    replaceWord(view, word('hernano'), 'hermano');

    expect(pieces()).toEqual([['her', 'strong'], ['mano', '']]);
  });

  it.each([
    ['ola', 'hola'],
    ['holaa', 'hola'],
    ['hol', 'hola'],
  ])('keeps the bold when %s becomes %s', (wrong, right) => {
    open([wrong, 'strong']);

    replaceWord(view, word(wrong), right);

    expect(pieces()).toEqual([[right, 'strong']]);
  });

  it('is undone at once', () => {
    open(['un '], ['eror', 'strong'], [' aquí']);
    const before = view.state.doc;

    replaceWord(view, word('eror', 4), 'error');
    undo(view.state, view.dispatch);

    expect(view.state.doc.eq(before)).toBe(true);
  });

  it('leaves alone a text that has changed', () => {
    open(['un burro']);
    const before = view.state.doc;

    replaceWord(view, word('vurro', 4), 'burro');
    replaceWord(view, word('vurro', 40), 'burro');

    expect(holdsWord(before, word('vurro', 40))).toBe(false);
    expect(view.state.doc).toBe(before);
  });
});
