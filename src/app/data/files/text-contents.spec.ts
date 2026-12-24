import { formatTextContents, parseTextContents } from './text-contents';

describe('parseTextContents', () => {
  it('takes the BOM and the CRLF line breaks out of the content', () => {
    expect(parseTextContents('\uFEFFuno\r\ndos\r\n')).toEqual({
      content: 'uno\ndos\n',
      format: { bom: true, lineBreak: '\r\n' },
    });
  });

  it('keeps LF when there is no line break or no text', () => {
    expect(parseTextContents('').format).toEqual({ bom: false, lineBreak: '\n' });
    expect(parseTextContents('uno').format.lineBreak).toBe('\n');
  });

  it('chooses the most frequent line break when they are mixed', () => {
    expect(parseTextContents('a\r\nb\r\nc\nd').format.lineBreak).toBe('\r\n');
    expect(parseTextContents('a\nb\nc\r\nd').format.lineBreak).toBe('\n');
    expect(parseTextContents('a\r\nb\nc').format.lineBreak).toBe('\n');
    expect(parseTextContents('a\rb\rc\n').format.lineBreak).toBe('\r');
  });
});

describe('formatTextContents', () => {
  it('gives back the original text', () => {
    for (const text of ['', 'ñ 😀', '\uFEFF', '\uFEFFa\r\n\r\nb', 'a\nb\n', 'a\rb']) {
      const { content, format } = parseTextContents(text);

      expect(formatTextContents(content, format)).toBe(text);
    }
  });

  it('writes new lines with the original line break', () => {
    expect(formatTextContents('a\nb\nc', { bom: false, lineBreak: '\r\n' })).toBe('a\r\nb\r\nc');
  });
});
