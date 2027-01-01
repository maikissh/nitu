import { AllSelection, TextSelection } from '@milkdown/kit/prose/state';
import { EditorView } from '@milkdown/kit/prose/view';

import { splitFrontMatter } from '../blocks/front-matter';
import { createMarkdownDocument } from '../markdown-document';
import { markedPassage } from './marked-passage';

const SOURCE = [
  '# Title',
  '',
  'First line',
  'second line',
  '',
  '- one',
  '- two',
  '',
  '| a | b |',
  '| - | - |',
  '| 1 | 2 |',
  '',
  '```ts',
  'const a = 1;',
  '',
  'const b = 2;',
  '```',
  '',
  'Last.',
  '',
].join('\n');

describe('markedPassage', () => {
  async function open(file: string) {
    const root = document.body.appendChild(document.createElement('div'));
    const spy = vi.spyOn(EditorView.prototype, 'someProp');
    const { head, body } = splitFrontMatter(file);
    let written = file;
    const markdown = await createMarkdownDocument(root, body, 'a', (next) => (written = head + next));
    const view = spy.mock.contexts.at(-1) as EditorView;
    spy.mockRestore();

    function position(text: string, offset: number) {
      let found = -1;
      view.state.doc.descendants((node, at) => {
        if (found < 0 && node.isText && node.text!.includes(text)) {
          found = at + node.text!.indexOf(text) + offset;
        }
      });
      expect(found).toBeGreaterThan(-1);
      return found;
    }

    function select(from: number, to = from) {
      view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, from, to)));
    }

    return {
      view,
      position,
      select,
      cursor: (text: string) => select(position(text, 1)),
      passage: () => markedPassage(head, markdown.markedBlocks()),
      async written() {
        await new Promise((resolve) => setTimeout(resolve, 20));
        return written;
      },
      async close() {
        await markdown.destroy();
        root.remove();
      },
    };
  }

  const lines = (file: string, first: number, last: number) => ({
    firstLine: first,
    lastLine: last,
    text: file.split('\n').slice(first - 1, last).join('\n'),
  });

  it.each([
    ['a paragraph', 'second line', 3, 4],
    ['a list', 'two', 6, 7],
    ['a table', '2', 9, 11],
    ['a code block', 'const b', 13, 17],
    ['the last paragraph', 'Last.', 19, 19],
  ])('gives the lines of %s', async (_, text, first, last) => {
    const editor = await open(SOURCE);

    editor.cursor(text);

    expect(editor.passage()).toEqual(lines(SOURCE, first, last));
    await editor.close();
  });

  it('gives whole blocks for a selection across several', async () => {
    const editor = await open(SOURCE);

    editor.select(editor.position('second', 2), editor.position('one', 1));

    expect(editor.passage()).toEqual(lines(SOURCE, 3, 7));
    await editor.close();
  });

  it('leaves out a block where the selection only reaches its start', async () => {
    const editor = await open(SOURCE);

    editor.select(editor.position('First', 0), editor.position('one', 0));

    expect(editor.passage()).toEqual(lines(SOURCE, 3, 4));
    await editor.close();
  });

  it('gives every line when everything is selected', async () => {
    const editor = await open(SOURCE);

    editor.view.dispatch(editor.view.state.tr.setSelection(new AllSelection(editor.view.state.doc)));

    expect(editor.passage()).toEqual(lines(SOURCE, 1, 19));
    await editor.close();
  });

  it('counts the lines of the front matter', async () => {
    const file = `---\ntitle: a\n---\n\n${SOURCE}`;
    const editor = await open(file);

    editor.cursor('two');

    expect(editor.passage()).toEqual(lines(file, 10, 11));
    await editor.close();
  });

  it('gives the lines of the text that would be saved after editing', async () => {
    const editor = await open(SOURCE);
    const end = editor.position('Title', 5);

    editor.select(end);
    editor.view.dispatch(editor.view.state.tr.split(end));
    editor.view.dispatch(editor.view.state.tr.insertText('New'));
    editor.cursor('const a');
    const passage = editor.passage();
    const saved = await editor.written();

    expect(saved).toContain('New');
    expect(passage).toEqual(lines(saved, 15, 19));
    await editor.close();
  });

  it('skips the empty lines that are not saved', async () => {
    const editor = await open('one\n\ntwo\n');
    const end = editor.position('one', 3);

    editor.view.dispatch(editor.view.state.tr.split(end).split(end + 2));
    editor.cursor('two');
    const passage = editor.passage();

    expect(passage).toEqual(lines(await editor.written(), 3, 3));
    await editor.close();
  });

  it('gives only the text when there is no map', () => {
    expect(markedPassage('---\n---\n', { source: SOURCE, ranges: null, text: 'two' })).toEqual({
      text: 'two',
    });
  });

  it('gives the lines around marked tasks, written breaks and link definitions', async () => {
    const file = [
      '- [✅] done',
      '- [❌] failed',
      '- [ ]',
      '',
      '<br />',
      '',
      '[ref]: https://example.com',
      '',
      '> See [this][ref].',
      '',
      '---',
      '',
      '![image](a.png)',
      '',
      '<div>html</div>',
      '',
      'End',
      '',
    ].join('\n');
    const editor = await open(file);

    editor.cursor('See');
    expect(editor.passage()).toEqual(lines(file, 9, 9));
    editor.cursor('End');
    expect(editor.passage()).toEqual(lines(file, 17, 17));
    editor.cursor('failed');
    expect(editor.passage()).toEqual(lines(file, 1, 3));
    editor.view.dispatch(editor.view.state.tr.insertText('new ', editor.position('End', 0)));
    editor.cursor('See');
    const passage = editor.passage();

    expect(passage).toEqual(lines(await editor.written(), 9, 9));
    await editor.close();
  });

  it('gives only the marked text when what is read does not match what is shown', async () => {
    const editor = await open('a\n');
    const { schema } = editor.view.state;

    editor.view.dispatch(
      editor.view.state.tr.insert(0, schema.nodes['paragraph'].create(null, schema.text(' '))),
    );
    editor.cursor('a');

    expect(editor.passage()).toEqual({ text: 'a' });
    await editor.close();
  });
});
