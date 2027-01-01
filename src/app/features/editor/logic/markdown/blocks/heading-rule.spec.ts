import { TextSelection } from '@milkdown/kit/prose/state';
import { EditorView } from '@milkdown/kit/prose/view';

import { createMarkdownDocument } from '../markdown-document';

describe('headings written with # and a space', () => {
  async function open(text: string) {
    const root = document.body.appendChild(document.createElement('div'));
    const spy = vi.spyOn(EditorView.prototype, 'someProp');
    let written = text;
    const markdown = await createMarkdownDocument(root, text, 'a', (changed) => (written = changed));
    const view = spy.mock.contexts.at(-1) as EditorView;
    spy.mockRestore();
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 1)));

    return {
      type(typed: string) {
        for (const character of typed) {
          const { from, to } = view.state.selection;
          const insert = () => view.state.tr.insertText(character, from, to);
          if (!view.someProp('handleTextInput', (handle) => handle(view, from, to, character, insert))) {
            view.dispatch(insert());
          }
        }
      },
      block() {
        const first = view.state.doc.firstChild!;
        return { type: first.type.name, level: first.attrs['level'], text: first.textContent };
      },
      async written() {
        await new Promise((resolve) => setTimeout(resolve, 20));
        return written.trim();
      },
      async close() {
        await markdown.destroy();
        root.remove();
      },
    };
  }

  it.each([1, 2, 3, 4, 5, 6])('turns a paragraph into a level %i heading', async (level) => {
    const editor = await open('');

    editor.type(`${'#'.repeat(level)} Title`);

    expect(editor.block()).toEqual({ type: 'heading', level, text: 'Title' });
    expect(await editor.written()).toBe(`${'#'.repeat(level)} Title`);
    await editor.close();
  });

  it.each([
    [1, 2],
    [3, 1],
    [2, 2],
    [6, 4],
  ])('sets the last level written, from %i to %i', async (first, last) => {
    const editor = await open('');

    editor.type(`${'#'.repeat(first)} ${'#'.repeat(last)} Title`);

    expect(editor.block()).toEqual({ type: 'heading', level: last, text: 'Title' });
    expect(await editor.written()).toBe(`${'#'.repeat(last)} Title`);
    await editor.close();
  });

  it.each([
    ['Title\n', 2],
    ['# Title\n', 2],
    ['### Title\n', 1],
  ])('sets the level written before the text of %j to %i', async (source, level) => {
    const editor = await open(source);

    editor.type(`${'#'.repeat(level)} `);

    expect(editor.block()).toEqual({ type: 'heading', level, text: 'Title' });
    expect(await editor.written()).toBe(`${'#'.repeat(level)} Title`);
    await editor.close();
  });

  it('leaves seven # as text', async () => {
    const editor = await open('');

    editor.type('####### Title');

    expect(editor.block()).toEqual({ type: 'paragraph', level: undefined, text: '####### Title' });
    expect(await editor.written()).toBe('\\####### Title');
    await editor.close();
  });
});
