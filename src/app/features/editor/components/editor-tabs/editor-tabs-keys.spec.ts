import { tabKeyTarget } from './editor-tabs-keys';

describe('tabKeyTarget', () => {
  it('moves with the arrows and wraps around', () => {
    expect(tabKeyTarget(3, 0, 'ArrowRight')).toBe(1);
    expect(tabKeyTarget(3, 2, 'ArrowRight')).toBe(0);
    expect(tabKeyTarget(3, 0, 'ArrowLeft')).toBe(2);
  });

  it('jumps to the ends', () => {
    expect(tabKeyTarget(3, 1, 'Home')).toBe(0);
    expect(tabKeyTarget(3, 1, 'End')).toBe(2);
  });

  it('ignores other keys', () => {
    expect(tabKeyTarget(3, 1, 'a')).toBeNull();
  });
});
