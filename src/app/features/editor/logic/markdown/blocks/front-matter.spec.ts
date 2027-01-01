import { splitFrontMatter } from './front-matter';

describe('splitFrontMatter', () => {
  it('sets apart the header of a page, with the blank lines after it', () => {
    expect(splitFrontMatter('---\ndescription: a\n---\n\n# Title\n')).toEqual({
      head: '---\ndescription: a\n---\n\n',
      body: '# Title\n',
    });
    expect(splitFrontMatter('---\n---')).toEqual({ head: '---\n---', body: '' });
  });

  it('leaves a text without a header whole', () => {
    for (const text of ['# Title\n\n---\n', '---\nnever closed\n', '']) {
      expect(splitFrontMatter(text)).toEqual({ head: '', body: text });
    }
  });
});
