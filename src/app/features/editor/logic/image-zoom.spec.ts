import { nextImageZoom } from './image-zoom';

describe('nextImageZoom', () => {
  it('zooms in twice and then fits the image again', () => {
    expect(nextImageZoom(1)).toBe(2);
    expect(nextImageZoom(2)).toBe(4);
    expect(nextImageZoom(4)).toBe(1);
  });
});
