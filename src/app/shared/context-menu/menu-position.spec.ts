import { menuStart } from './menu-position';

describe('menuStart', () => {
  it('opens from the pointer while the menu fits after it', () => {
    expect(menuStart(100, 200, 800)).toBe(100);
    expect(menuStart(600, 200, 800)).toBe(600);
  });

  it('opens towards the other side when it does not fit', () => {
    expect(menuStart(700, 200, 800)).toBe(500);
  });

  it('stays inside a window too small for either side', () => {
    expect(menuStart(150, 200, 300)).toBe(0);
    expect(menuStart(50, 400, 300)).toBe(0);
  });
});
