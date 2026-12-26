import { viewKindOf } from './view-kind';

describe('viewKindOf', () => {
  it('offers another view only for Markdown, HTML and SVG', () => {
    expect(viewKindOf('/a/README.md')).toBe('markdown');
    expect(viewKindOf('C:\\a\\notes.MARKDOWN')).toBe('markdown');
    expect(viewKindOf('/a/maqueta.html')).toBe('html');
    expect(viewKindOf('/a/logo.SVG')).toBe('svg');
    expect(viewKindOf('/a/main.ts')).toBeNull();
    expect(viewKindOf('/a/LICENSE')).toBeNull();
  });

  it('shows the images that are not text', () => {
    for (const name of ['a.png', 'a.JPG', 'a.jpeg', 'a.gif', 'a.webp', 'a.avif', 'a.bmp', 'a.ico']) {
      expect(viewKindOf(`/x/${name}`)).toBe('image');
    }
    expect(viewKindOf('/x/png')).toBeNull();
  });
});
