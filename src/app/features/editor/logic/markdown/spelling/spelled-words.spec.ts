import { EditorView } from '@milkdown/kit/prose/view';

import { splitFrontMatter } from '../blocks/front-matter';
import { createMarkdownDocument } from '../markdown-document';
import { spelledWords } from './spelled-words';

describe('spelledWords', () => {
  async function read<T>(file: string, act: (view: EditorView) => T): Promise<T> {
    const root = document.body.appendChild(document.createElement('div'));
    const spy = vi.spyOn(EditorView.prototype, 'someProp');
    const markdown = await createMarkdownDocument(root, splitFrontMatter(file).body, 'a', () => {});
    const view = spy.mock.contexts.at(-1) as EditorView;
    spy.mockRestore();
    const result = act(view);
    await markdown.destroy();
    root.remove();
    return result;
  }

  const texts = (file: string) =>
    read(file, (view) => spelledWords(view.state.doc).map((word) => word.text));

  it.each([
    ['inline code', 'uno `const vurro` dos'],
    ['code glued to a word', 'uno `npm`s dos'],
    ['code blocks', 'uno\n\n```ts\nconst vurro = 1;\n```\n\ndos'],
    ['links', 'uno [vurro aqui](https://example.com) dos'],
    ['a word partly linked', 'uno vur[ro](https://example.com) dos'],
    ['addresses', 'uno <https://example.com> www.example.com example.org dos'],
    ['e-mail addresses', 'uno persona@example.com dos'],
    ['paths', 'uno src/app/main ~/notas C:\\\\Users\\\\ana .gitignore README.md dos'],
    ['words with figures', 'uno h264 3ro 2026 dos'],
    ['words with an underscore', 'uno data\\_store \\_privado dos'],
    ['words with capitals inside', 'uno dataStore McDonald dos'],
    ['acronyms', 'uno API APIs CANCIÓN API-first dos'],
    ['images and HTML', 'uno ![vurro](a.png) <span> dos'],
  ])('skips %s', async (_, file) => {
    expect(await texts(file)).toEqual(['uno', 'dos']);
  });

  it('leaves out the front matter', async () => {
    expect(await texts('---\ntitle: vurro\n---\n\nuno')).toEqual(['uno']);
  });

  it('keeps accents and the letter ñ', async () => {
    expect(await texts('Árbol, niño; pingüino… ¿Qué? ...y')).toEqual([
      'Árbol',
      'niño',
      'pingüino',
      'Qué',
      'y',
    ]);
  });

  it('keeps straight and curly apostrophes inside a word', async () => {
    expect(await texts("don't don’t 'uno' ‘dos’ d’Artagnan")).toEqual([
      "don't",
      'don’t',
      'uno',
      'dos',
      'd’Artagnan',
    ]);
  });

  it('keeps hyphenated words whole and drops loose hyphens', async () => {
    expect(await texts('teórico-práctico Jean-Paul pre- -post uno—dos')).toEqual([
      'teórico-práctico',
      'Jean-Paul',
      'pre',
      'post',
      'uno',
      'dos',
    ]);
  });

  it('reads headings, lists, tasks, quotes and tables', async () => {
    const file = '# uno\n\n- dos\n- [ ] tres\n\n> cuatro\n\n| cinco |\n| - |\n| seis |\n';

    expect(await texts(file)).toEqual(['uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis']);
  });

  it('separates the words around a line break', async () => {
    expect(await texts('uno\\\ndos')).toEqual(['uno', 'dos']);
  });

  it('joins a word split by formatting and places it in the document', async () => {
    const found = await read('a pa**la**_bra_ b', (view) =>
      spelledWords(view.state.doc).map((word) => ({
        ...word,
        shown: view.state.doc.textBetween(word.from, word.to),
      })),
    );

    expect(found[1]).toEqual({ text: 'palabra', shown: 'palabra', from: 3, to: 10 });
  });

  it('gives the whole blocks touched by a range', async () => {
    const [inside, across] = await read('uno dos\n\ntres\n\ncuatro', (view) => [
      spelledWords(view.state.doc, 2, 2),
      spelledWords(view.state.doc, 10, 17),
    ]);

    expect(inside.map((word) => word.text)).toEqual(['uno', 'dos']);
    expect(across).toEqual([
      { text: 'tres', from: 10, to: 14 },
      { text: 'cuatro', from: 16, to: 22 },
    ]);
  });
});
