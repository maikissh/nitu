import { dropIndex } from './drop-index';

describe('dropIndex', () => {
  it('counts the other projects above the pointer', () => {
    expect(dropIndex([10, 20, 30], 5)).toBe(0);
    expect(dropIndex([10, 20, 30], 25)).toBe(2);
    expect(dropIndex([10, 20, 30], 99)).toBe(3);
  });
});
