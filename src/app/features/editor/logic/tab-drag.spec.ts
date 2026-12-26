import { splitEdge } from './tab-drag';

describe('splitEdge', () => {
  const box = { left: 0, top: 0, width: 100, height: 100 };

  it('splits only near the right or the bottom edge', () => {
    expect(splitEdge(box, 50, 50)).toBeNull();
    expect(splitEdge(box, 90, 50)).toBe('right');
    expect(splitEdge(box, 50, 90)).toBe('down');
    expect(splitEdge(box, 95, 80)).toBe('right');
  });
});
