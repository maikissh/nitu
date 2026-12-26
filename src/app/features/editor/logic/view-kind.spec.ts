import { viewKindOf } from './view-kind';

describe('viewKindOf', () => {
  it('offers another view only for Markdown and HTML', () => {
    expect(viewKindOf('/a/README.md')).toBe('markdown');
    expect(viewKindOf('C:\\a\\notes.MARKDOWN')).toBe('markdown');
    expect(viewKindOf('/a/maqueta.html')).toBe('html');
    expect(viewKindOf('/a/main.ts')).toBeNull();
    expect(viewKindOf('/a/LICENSE')).toBeNull();
  });
});
