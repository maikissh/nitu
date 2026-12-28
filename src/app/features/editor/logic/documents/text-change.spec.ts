import { findLineChanges, findTextChange } from './text-change';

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

describe('findLineChanges', () => {
  function applied(before: string, after: string, limit?: number) {
    const changes = findLineChanges(before, after, limit);
    const text = [...changes]
      .reverse()
      .reduce((done, { from, to, insert }) => done.slice(0, from) + insert + done.slice(to), before);
    expect(text).toBe(after);
    return changes;
  }

  it('gives nothing for the same text', () => {
    expect(applied('a\nb', 'a\nb')).toEqual([]);
  });

  it('keeps separate changes apart', () => {
    expect(applied('uno\ndos\ntres\ncuatro\n', 'UNO\ndos\ntres\nCUATRO\n')).toEqual([
      { from: 0, to: 3, insert: 'UNO' },
      { from: 13, to: 19, insert: 'CUATRO' },
    ]);
  });

  it('adds at the end without touching the last line', () => {
    expect(applied('a\nb', 'a\nb\nc')).toEqual([{ from: 3, to: 3, insert: '\nc' }]);
  });

  it('gives one block when the texts differ too much', () => {
    expect(applied('a\nx\nb\ny\nc', '1\nx\n2\ny\n3', 2)).toEqual([
      { from: 0, to: 9, insert: '1\nx\n2\ny\n3' },
    ]);
  });

  it('rebuilds any mix of added, removed and changed lines', () => {
    let seed = 7;
    const random = (top: number) => (seed = (seed * 48271) % 2147483647) % top;
    const text = () => Array.from({ length: random(12) }, () => 'abc'[random(3)]).join('\n');

    for (let round = 0; round < 500; round += 1) {
      applied(text(), text() + (random(2) ? '\n' : ''));
    }
  });
});
