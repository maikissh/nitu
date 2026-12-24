import { sizeAfterDrag, sizeAfterKey } from './resize-handle-size';

const range = { min: 12, max: 40 };

describe('sizeAfterDrag', () => {
  it('adds the dragged distance as a percentage of the total', () => {
    expect(sizeAfterDrag(22, 100, 1000, range)).toBe(32);
    expect(sizeAfterDrag(22, -33, 1000, range)).toBe(18.7);
  });

  it('keeps the size inside the range', () => {
    expect(sizeAfterDrag(22, 900, 1000, range)).toBe(40);
    expect(sizeAfterDrag(22, -900, 1000, range)).toBe(12);
  });

  it('keeps the size when there is no room to measure', () => {
    expect(sizeAfterDrag(22, 100, 0, range)).toBe(22);
  });
});

describe('sizeAfterKey', () => {
  it('moves the border in the direction of the arrow', () => {
    expect(sizeAfterKey('ArrowRight', 22, false, range)).toBe(23);
    expect(sizeAfterKey('ArrowLeft', 22, false, range)).toBe(21);
    expect(sizeAfterKey('ArrowRight', 22, true, range)).toBe(21);
    expect(sizeAfterKey('ArrowLeft', 22, true, range)).toBe(23);
  });

  it('jumps to the limits', () => {
    expect(sizeAfterKey('Home', 22, false, range)).toBe(12);
    expect(sizeAfterKey('End', 22, true, range)).toBe(40);
  });

  it('stops at the limits', () => {
    expect(sizeAfterKey('ArrowLeft', 12, false, range)).toBe(12);
    expect(sizeAfterKey('ArrowRight', 40, false, range)).toBe(40);
  });

  it('ignores other keys', () => {
    expect(sizeAfterKey('Tab', 22, false, range)).toBeNull();
  });
});
