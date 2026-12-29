import { bareEmptyItems } from './empty-items';

describe('bareEmptyItems', () => {
  it('writes an empty item without the placeholder', () => {
    expect(bareEmptyItems('- <br />\n')).toBe('-\n');
    expect(bareEmptyItems('a\n\n1. <br />\n2. b\n')).toBe('a\n\n1.\n2. b\n');
    expect(bareEmptyItems('> * a\n> * <br />\n')).toBe('> * a\n> *\n');
  });

  it('keeps it where removing it would change the text', () => {
    for (const text of [
      '- a\n  - <br />\n',
      'texto\n- <br />\n',
      '- <br />\n\n  b\n',
      '```\n- <br />\n```\n',
      '- [ ] <br />\n',
      'a <br />\n',
      '<br />\n',
    ]) {
      expect(bareEmptyItems(text)).toBe(text);
    }
  });
});
