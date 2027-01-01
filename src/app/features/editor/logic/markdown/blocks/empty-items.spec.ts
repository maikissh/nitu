import { TextSelection } from '@milkdown/kit/prose/state';
import { EditorView } from '@milkdown/kit/prose/view';

import { cleanEmptyBlocks } from './empty-items';
import { createMarkdownDocument } from '../markdown-document';

const lines = (...all: string[]) => all.join('\n');

describe('cleanEmptyBlocks', () => {
  const added = '<br\t/>';

  it('writes an empty item without the placeholder', () => {
    expect(cleanEmptyBlocks(`- ${added}\n`)).toBe('-\n');
    expect(cleanEmptyBlocks(`a\n\n1. ${added}\n2. b\n`)).toBe('a\n\n1.\n2. b\n');
    expect(cleanEmptyBlocks(`> * a\n> * ${added}\n`)).toBe('> * a\n> *\n');
  });

  it.each(['-', '*', '+', '1.', '2)'])('writes an empty task after %s bare', (marker) => {
    for (const box of ['[ ]', '[x]']) {
      expect(cleanEmptyBlocks(`${marker} ${box} ${added}\n`)).toBe(`${marker} ${box}\n`);
    }
  });

  it('writes an empty task bare when nested or followed by a list', () => {
    expect(cleanEmptyBlocks(`- a\n  - [ ] ${added}\n`)).toBe('- a\n  - [ ]\n');
    expect(cleanEmptyBlocks(`- [ ] ${added}\n  - b\n`)).toBe('- [ ]\n  - b\n');
  });

  it('removes empty lines with their separation', () => {
    expect(cleanEmptyBlocks(`a\n\n${added}\n\n${added}\n\nb\n`)).toBe('a\n\nb\n');
    expect(cleanEmptyBlocks(`a\n\n${added}\n`)).toBe('a\n');
    expect(cleanEmptyBlocks(`${added}\n`)).toBe('');
    expect(cleanEmptyBlocks(`a\r\n\r\n${added}\r\n\r\nb\r\n`)).toBe('a\r\n\r\nb\r\n');
    expect(cleanEmptyBlocks(`> a\n>\n> ${added}\n\nb\n`)).toBe('> a\n\nb\n');
  });

  it('keeps the placeholder where removing it would change the text', () => {
    for (const [from, to] of [
      [`- a\n  - ${added}\n`, '- a\n  - <br />\n'],
      [`texto\n- ${added}\n`, 'texto\n- <br />\n'],
      [`- ${added}\n\n  b\n`, '- <br />\n\n  b\n'],
      [`| ${added} |\n`, '| <br /> |\n'],
    ]) {
      expect(cleanEmptyBlocks(from)).toBe(to);
    }
  });

  it('keeps written breaks and code', () => {
    for (const text of ['<br />\n', 'a\n\n<br>\n\nb\n', '- <br />\n', '```\n- <br />\n```\n']) {
      expect(cleanEmptyBlocks(text)).toBe(text);
    }
  });
});

describe('empty blocks in the file', () => {
  async function open(source: string) {
    const root = document.body.appendChild(document.createElement('div'));
    const spy = vi.spyOn(EditorView.prototype, 'someProp');
    let written = source;
    const markdown = await createMarkdownDocument(root, source, 'a', (next) => (written = next));
    const view = spy.mock.contexts.at(-1) as EditorView;
    spy.mockRestore();

    return {
      view,
      placeAtEnd(text: string) {
        let found = -1;
        view.state.doc.descendants((node, position) => {
          if (found < 0 && node.type.name === 'paragraph' && node.textContent === text) {
            found = position + 1 + text.length;
          }
        });
        expect(found).toBeGreaterThan(-1);
        view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, found)));
      },
      press(key: string) {
        const event = new KeyboardEvent('keydown', { key });
        view.someProp('handleKeyDown', (handle) => handle(view, event));
      },
      type(text: string) {
        const { from, to } = view.state.selection;
        view.dispatch(view.state.tr.insertText(text, from, to));
      },
      boxes() {
        const found: [boolean | null, string | null, string][] = [];
        view.state.doc.descendants((node) => {
          if (node.type.name === 'list_item') {
            found.push([node.attrs['checked'], node.attrs['mark'], node.textContent]);
          }
        });
        return found;
      },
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

  describe.each(['-', '*', '+', '1.'])('in a list of %s', (marker) => {
    const second = marker === '1.' ? '2.' : marker;

    it.each([
      ['[ ]', false, null],
      ['[x]', true, null],
      ['[✅]', true, '✅'],
      ['[❌]', true, '❌'],
    ])('reopens an empty %s as a task', async (box, checked, mark) => {
      const source = lines(`${marker} one`, `${second} ${box}`, '');

      const editor = await open(source);

      expect(editor.boxes()).toEqual([
        [null, null, 'one'],
        [checked, mark, ''],
      ]);
      editor.placeAtEnd('one');
      editor.type('!');
      const written = await editor.written();
      expect(written).toContain(box);
      expect(written).not.toContain('<br');
      await editor.close();

      const again = await open(written);
      expect(again.boxes()).toEqual([
        [null, null, 'one!'],
        [checked, mark, ''],
      ]);
      await again.close();
    });
  });

  it.each(['[ ]', '[x]', '[✅]', '[❌]'])('saves the task added after %s bare', async (box) => {
    const editor = await open(`- ${box} done\n`);
    editor.placeAtEnd('done');

    editor.press('Enter');

    const written = await editor.written();
    expect(written).toBe(lines(`- ${box} done`, '- [ ]', ''));
    await editor.close();

    const again = await open(written);
    expect(again.boxes()[1]).toEqual([false, null, '']);
    await again.close();
  });

  it.each(['[x]', '[✅]'])('saves a reopened empty %s without a break once unchecked', async (box) => {
    const editor = await open(`- ${box}\n`);
    let item = -1;
    editor.view.state.doc.descendants((node, position) => {
      if (node.type.name === 'list_item') {
        item = position;
      }
    });

    editor.view.dispatch(
      editor.view.state.tr
        .setNodeAttribute(item, 'checked', false)
        .setNodeAttribute(item, 'mark', null),
    );

    expect(await editor.written()).toBe('- [ ]\n');
    await editor.close();
  });

  it('reopens an empty task above its subtasks', async () => {
    const editor = await open('- [ ]\n  - [ ] b\n');

    expect(editor.boxes()).toEqual([
      [false, null, 'b'],
      [false, null, 'b'],
    ]);
    await editor.close();
  });

  it('keeps a bracket written as text', async () => {
    const editor = await open('- \\[ ]\n');

    expect(editor.boxes()).toEqual([[null, null, '[ ]']]);
    await editor.close();
  });

  it.each([
    ['a\n', 'a', 'a\n'],
    ['a\n\nb\n', 'a', 'a\n\nb\n'],
    ['- a\n', 'a', '- a\n'],
    ['> a\n\nb\n', 'a', '> a\n\nb\n'],
  ])('writes no break after several Enter in %j', async (source, at, expected) => {
    const editor = await open(source);
    editor.placeAtEnd(at);

    for (let times = 0; times < 4; times++) {
      editor.press('Enter');
    }

    expect(await editor.written()).toBe(expected);
    await editor.close();
  });

  it('writes no break between the text typed after several Enter', async () => {
    const editor = await open('a\n\nb\n');
    editor.placeAtEnd('a');

    for (let times = 0; times < 4; times++) {
      editor.press('Enter');
    }
    editor.type('c');

    expect(await editor.written()).toBe('a\n\nc\n\nb\n');
    await editor.close();
  });

  it('leaves the other blocks alone after an empty line splits a list', async () => {
    const editor = await open('# T\n\n- one\n- two\n- three\n\n+ other\n\n__end__\n');
    editor.placeAtEnd('one');

    editor.press('Enter');
    editor.press('Enter');

    const written = await editor.written();
    expect(written).not.toContain('<br');
    expect(written).toContain('# T\n\n');
    expect(written).toContain('__end__\n');
    await editor.close();
  });

  it.each([
    'a\n\n<br />\n\nb\n',
    '> a\n>\n> <br />\n>\n> b\n',
    '- <br />\n- b\n',
    '| a |\n| - |\n| <br /> |\n',
  ])('keeps the breaks written in %j', async (source) => {
    const editor = await open(`${source}\nlast\n`);
    editor.placeAtEnd('last');
    editor.type('!');
    expect(await editor.written()).toBe(`${source}\nlast!\n`);
    await editor.close();
  });

  it('keeps a written break when its block is written again', async () => {
    const editor = await open('> a\n>\n> <br />\n>\n> b\n');
    editor.placeAtEnd('b');

    editor.type('!');

    expect(await editor.written()).toBe('> a\n>\n> <br />\n>\n> b!\n');
    await editor.close();
  });

  it('does not repeat a written break with Enter', async () => {
    const editor = await open('a\n\n<br />\n\nb\n');
    editor.placeAtEnd('');

    editor.press('Enter');
    editor.press('Enter');

    expect((await editor.written()).match(/<br/g)).toHaveLength(1);
    await editor.close();
  });
});
