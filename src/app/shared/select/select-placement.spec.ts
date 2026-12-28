import { placeSelectList } from './select-placement';

describe('placeSelectList', () => {
  const viewport = { width: 800, height: 600 };
  const anchor = (top: number, right = 500) => ({ top, bottom: top + 32, right, width: 180 });

  it('opens below, ending where the control ends', () => {
    expect(placeSelectList(anchor(100), { width: 200, height: 300 }, viewport, 4)).toEqual({
      left: 300,
      top: 136,
      blockSize: 300,
    });
  });

  it('opens upwards when it does not fit below', () => {
    expect(placeSelectList(anchor(500), { width: 200, height: 300 }, viewport, 4)).toEqual({
      left: 300,
      top: 196,
      blockSize: 300,
    });
  });

  it('takes the roomier side and shortens the list when it fits on neither', () => {
    expect(placeSelectList(anchor(200), { width: 200, height: 500 }, viewport, 4)).toMatchObject({
      top: 236,
      blockSize: 360,
    });
    expect(placeSelectList(anchor(400), { width: 200, height: 500 }, viewport, 4)).toMatchObject({
      top: 4,
      blockSize: 392,
    });
  });

  it('stays inside the window on both sides', () => {
    expect(placeSelectList(anchor(100, 100), { width: 200, height: 100 }, viewport, 4).left).toBe(4);
    expect(placeSelectList(anchor(100, 820), { width: 200, height: 100 }, viewport, 4).left).toBe(596);
  });
});
