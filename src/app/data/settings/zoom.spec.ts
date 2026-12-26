import { createInitialData } from '../storage/initial-data';
import { changeZoom } from './zoom';

describe('changeZoom', () => {
  const data = createInitialData();

  it('moves along the usual steps and goes back to normal', () => {
    const bigger = changeZoom(data, 'in')!;

    expect(bigger.zoom).toBe(1.1);
    expect(changeZoom(bigger, 'in')?.zoom).toBe(1.25);
    expect(changeZoom(data, 'out')?.zoom).toBe(0.9);
    expect(changeZoom({ ...data, zoom: 1.2 }, 'out')?.zoom).toBe(1.1);
    expect(changeZoom(bigger, 'reset')?.zoom).toBe(1);
    expect(data.zoom).toBeUndefined();
  });

  it('goes from 25 % to 500 % and changes nothing past them', () => {
    expect(changeZoom({ ...data, zoom: 4 }, 'in')?.zoom).toBe(5);
    expect(changeZoom({ ...data, zoom: 0.33 }, 'out')?.zoom).toBe(0.25);
    expect(changeZoom({ ...data, zoom: 5 }, 'in')).toBeNull();
    expect(changeZoom({ ...data, zoom: 0.25 }, 'out')).toBeNull();
    expect(changeZoom(data, 'reset')).toBeNull();
  });
});
