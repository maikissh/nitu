import { FONT_SIZES, fontSizeKey, isFontSize } from './font-sizes';

describe('isFontSize', () => {
  it('only accepts the sizes of the scale', () => {
    expect(FONT_SIZES.every(isFontSize)).toBe(true);
    expect([9, 15, 26, '14', null].some(isFontSize)).toBe(false);
  });
});

describe('fontSizeKey', () => {
  it('gives the key of the size in the scale', () => {
    expect(FONT_SIZES.map(fontSizeKey)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });
});
