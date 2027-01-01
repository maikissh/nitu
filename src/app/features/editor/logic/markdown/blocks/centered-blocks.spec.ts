import { createMarkdownDocument } from '../markdown-document';

describe('centeredContent', () => {
  async function open(lines: string[]) {
    const text = lines.join('\n\n') + '\n';
    const root = document.createElement('div');
    const view = await createMarkdownDocument(root, text, 'x', () => {});
    const withClass = (name: string) =>
      [...root.querySelectorAll(`.${name}`)].map((element) => element.textContent);
    return { text, view, tags: withClass('markdown-tag'), centered: withClass('markdown-centered') };
  }

  it('centers what is between the tags and hides them, without changing the text', async () => {
    const { text, view, tags, centered } = await open(['<div align="center">', '# Uno', 'dos', '</div>', 'tres']);

    expect(tags).toEqual(['<div align="center">', '</div>']);
    expect(centered).toEqual(['Uno', 'dos']);
    expect(view.markdown()).toBe(text);
  });

  it('sees links, images and centered blocks the same with Windows line endings', async () => {
    const lines = ['<div align="center">', '# Uno', '<img src="a.png">', '</div>', '[dos](<../mi nota.md>) [tres](a%20b.md#x)'];
    const shown: string[][] = [];
    for (const newline of ['\n', '\r\n']) {
      const text = lines.join(newline + newline) + newline;
      const root = document.createElement('div');
      const view = await createMarkdownDocument(root, text, 'x', () => {});
      await view.imagesSettled();
      expect(view.markdown()).toBe(text);
      shown.push([
        ...[...root.querySelectorAll('.markdown-centered')].map((block) => block.textContent ?? ''),
        ...[...root.querySelectorAll('a')].map((link) => link.getAttribute('href') ?? ''),
        ...[...root.querySelectorAll('.markdown-image')].map((image) => image.getAttribute('title') ?? ''),
      ]);
      await view.destroy();
    }

    expect(shown[1]).toEqual(shown[0]);
    expect(shown[0]).toContain('a%20b.md#x');
    expect(shown[0]).toContain('a.png');
  });

  it('pairs each closing tag with its own', async () => {
    const { tags, centered } = await open(['<div align=center>', '<div>', 'uno', '</div>', 'dos', '</div>', 'tres']);

    expect(tags).toEqual(['<div align=center>', '</div>']);
    expect(centered).toEqual(['<div>', 'uno', '</div>', 'dos']);
  });

  it('shows the tags that are not closed or do not center', async () => {
    for (const lines of [
      ['<div align="center">', 'uno'],
      ['<div align="left">', 'uno', '</div>'],
      ['<div data-align="center">', 'uno', '</div>'],
      ['uno', '</div>'],
    ]) {
      const { tags, centered } = await open(lines);
      expect([tags, centered]).toEqual([[], []]);
    }
  });
});
