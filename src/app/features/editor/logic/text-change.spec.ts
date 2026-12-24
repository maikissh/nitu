import { findTextChange } from './text-change';

describe('findTextChange', () => {
  function apply(before: string, after: string): string {
    const { from, to, insert } = findTextChange(before, after);
    return before.slice(0, from) + insert + before.slice(to);
  }

  it('limits the change to what differs', () => {
    expect(findTextChange('uno\ndos\ntres', 'uno\nDOS\ntres')).toEqual({
      from: 4,
      to: 7,
      insert: 'DOS',
    });
  });

  it('turns one text into the other', () => {
    const texts = ['', 'a', 'aaa', 'aa', 'abab', 'ab', 'x\ny\n', 'y\n', '👋 año'];

    for (const before of texts) {
      for (const after of texts) {
        expect(apply(before, after)).toBe(after);
      }
    }
  });
});
