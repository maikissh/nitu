import { searchKeyTarget } from './search-panel-keys';

describe('searchKeyTarget', () => {
  it('moves one result with the arrows and a page with the page keys', () => {
    expect(searchKeyTarget(50, 10, 'ArrowDown', 8)).toBe(11);
    expect(searchKeyTarget(50, 10, 'ArrowUp', 8)).toBe(9);
    expect(searchKeyTarget(50, 10, 'PageDown', 8)).toBe(18);
    expect(searchKeyTarget(50, 10, 'PageUp', 8)).toBe(2);
  });

  it('stops at both ends', () => {
    expect(searchKeyTarget(3, 0, 'ArrowUp', 8)).toBe(0);
    expect(searchKeyTarget(3, 2, 'PageDown', 8)).toBe(2);
    expect(searchKeyTarget(0, 0, 'ArrowDown', 8)).toBe(0);
  });

  it('leaves other keys to the field', () => {
    expect(searchKeyTarget(3, 1, 'Home', 8)).toBeNull();
    expect(searchKeyTarget(3, 1, 'a', 8)).toBeNull();
  });
});
