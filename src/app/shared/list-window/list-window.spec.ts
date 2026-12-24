import { anchoredScrollTop, scrollTopShowing, visibleIndexes } from './list-window';

describe('visibleIndexes', () => {
  it('renders only the rows around the viewport', () => {
    const indexes = visibleIndexes(5000, 20, 2000, 200, -1);

    expect(indexes[0]).toBe(90);
    expect(indexes.at(-1)).toBe(119);
  });

  it('keeps the row of the cursor even when it is far away', () => {
    expect(visibleIndexes(5000, 20, 2000, 200, 4999).at(-1)).toBe(4999);
    expect(visibleIndexes(5000, 20, 2000, 200, 0)[0]).toBe(0);
  });

  it('renders a first batch before knowing the size of a row', () => {
    expect(visibleIndexes(5000, 0, 0, 0, -1)).toHaveLength(50);
  });

  it('copes with fewer rows than the scroll position', () => {
    expect(visibleIndexes(3, 20, 2000, 200, -1)).toEqual([]);
    expect(visibleIndexes(0, 20, 0, 200, 0)).toEqual([]);
  });
});

describe('scrollTopShowing', () => {
  it('stays when the row is already in view', () => {
    expect(scrollTopShowing(3, 20, 0, 200)).toBe(0);
  });

  it('moves just enough to show a row above or below', () => {
    expect(scrollTopShowing(2, 20, 100, 200)).toBe(40);
    expect(scrollTopShowing(20, 20, 0, 200)).toBe(220);
  });
});

describe('anchoredScrollTop', () => {
  const ids = ['a', 'b', 'c', 'd'];

  it('follows the first visible row when rows appear or go above it', () => {
    expect(anchoredScrollTop(ids, ['new', ...ids], 20, 45)).toBe(65);
    expect(anchoredScrollTop(ids, ['b', 'c', 'd'], 20, 45)).toBe(25);
  });

  it('stays at the top, or when that row is gone', () => {
    expect(anchoredScrollTop(ids, ['new', ...ids], 20, 0)).toBe(0);
    expect(anchoredScrollTop(ids, ['a', 'b', 'd'], 20, 45)).toBe(45);
    expect(anchoredScrollTop(ids, ids, 0, 45)).toBe(45);
  });
});
