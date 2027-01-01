import { createMarkdownDocument } from '../markdown-document';
import { ImageAddress, readImageTag } from './shown-images';

describe('readImageTag', () => {
  it('reads the source, the text and the width of a lone tag', () => {
    expect(readImageTag('<img src="a.svg" width="96" alt="Logo">')).toEqual({
      source: 'a.svg',
      text: 'Logo',
      width: 96,
    });
    expect(readImageTag("<IMG src='a.png' width='50%' />\n")).toEqual({ source: 'a.png', text: '' });
  });

  it('leaves the rest of the HTML as it is', () => {
    for (const html of ['<div align="center">', '</div>', '<img alt="x">', '<p><img src="a.png"></p>']) {
      expect(readImageTag(html)).toBeNull();
    }
  });
});

describe('shownImages', () => {
  const TEXT = [
    '<div align="center">', '',
    '<img src="logo.svg" width="96" alt="Logo" onerror="x()">', '',
    '</div>', '',
    '![Una foto](foto.png)', '',
    '![Etiqueta](https://x.y/a.svg)', '',
  ].join('\n');

  async function open(addressOf: ImageAddress) {
    const root = document.createElement('div');
    const view = await createMarkdownDocument(root, TEXT, 'x', () => {}, undefined, addressOf);
    await vi.waitFor(() => expect(root.querySelector('.markdown-image--missing')).not.toBeNull());
    return { root, view };
  }

  const local: ImageAddress = async (source) => (source.startsWith('https:') ? null : `preview://${source}`);

  it('shows the images of the project and the text of the others', async () => {
    const { root } = await open(local);
    const images = [...root.querySelectorAll('img')];

    expect(images.map((image) => image.getAttribute('src'))).toEqual(
      expect.arrayContaining(['preview://logo.svg', 'preview://foto.png']),
    );
    const logo = images.find((image) => image.alt === 'Logo')!;
    expect(logo.width).toBe(96);
    expect(logo.hasAttribute('onerror')).toBe(false);
    const missing = root.querySelector<HTMLElement>('.markdown-image--missing')!;
    expect(missing.textContent).toBe('Etiqueta');
    expect(missing.title).toBe('https://x.y/a.svg');
    expect(root.textContent).toContain('<div align="center">');
  });

  it('shows the text when the image cannot be loaded, and says when all have finished', async () => {
    const { root, view } = await open(local);
    const settled = vi.fn();
    void view.imagesSettled().then(settled);

    root.querySelector('img[alt="Logo"]')!.dispatchEvent(new Event('load'));
    await Promise.resolve();
    expect(settled).not.toHaveBeenCalled();
    root.querySelector('img[alt="Una foto"]')!.dispatchEvent(new Event('error'));

    await vi.waitFor(() => expect(settled).toHaveBeenCalled());
    expect(root.querySelector('img[alt="Una foto"]')).toBeNull();
    expect(root.textContent).toContain('Una foto');
  });

  it('does not change what is written', async () => {
    const { view } = await open(local);

    expect(view.markdown()).toBe(TEXT);
  });
});
