import { edgeScroll, sortIndex, splitEdge, tabShift, zoneGap } from './tab-drag';

describe('splitEdge', () => {
  const box = { left: 0, top: 0, width: 100, height: 100 };

  it('splits only near the right or the bottom edge', () => {
    expect(splitEdge(box, 50, 50)).toBeNull();
    expect(splitEdge(box, 90, 50)).toBe('right');
    expect(splitEdge(box, 50, 90)).toBe('down');
    expect(splitEdge(box, 95, 80)).toBe('right');
  });
});

describe('sortIndex', () => {
  const others = [
    { left: 0, width: 100 },
    { left: 200, width: 40 },
  ];

  it('keeps its place until an edge passes the middle of a neighbor', () => {
    expect(sortIndex(others, 1, { left: 100, width: 100 })).toBe(1);
    expect(sortIndex(others, 1, { left: 49, width: 100 })).toBe(0);
    expect(sortIndex(others, 1, { left: 121, width: 100 })).toBe(2);
  });

  it('accepts a bar without other tabs', () => {
    expect(sortIndex([], 0, { left: 500, width: 100 })).toBe(0);
  });
});

describe('tabShift', () => {
  it('moves aside the tabs between where it was and where it goes', () => {
    expect([0, 1, 2].map((position) => tabShift(position, 0, 2))).toEqual([1, 1, 0]);
    expect([0, 1, 2].map((position) => tabShift(position, 3, 1))).toEqual([0, -1, -1]);
    expect([0, 1].map((position) => tabShift(position, 1, null))).toEqual([0, 1]);
  });
});

describe('zoneGap', () => {
  const dragged = { key: 'a', from: 'one', fromIndex: 1, room: 100 };

  it('keeps the place while there is nowhere else to drop', () => {
    expect(zoneGap({ ...dragged, drop: null }, 'one')).toBe(1);
    expect(zoneGap({ ...dragged, drop: null }, 'two')).toBeNull();
  });

  it('opens the gap only in the zone that receives the tab', () => {
    const drop = { zone: 'two', index: 0 };
    expect(zoneGap({ ...dragged, drop }, 'two')).toBe(0);
    expect(zoneGap({ ...dragged, drop }, 'one')).toBeNull();
  });
});

describe('edgeScroll', () => {
  it('scrolls only near the sides of the bar', () => {
    const bar = { left: 100, width: 300 };

    expect(edgeScroll(bar, 110)).toBeLessThan(0);
    expect(edgeScroll(bar, 250)).toBe(0);
    expect(edgeScroll(bar, 390)).toBeGreaterThan(0);
  });
});
