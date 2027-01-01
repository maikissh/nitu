import { createInitialData } from '../../../storage/initial-data';
import { setReduceMotion } from './motion';

describe('setReduceMotion', () => {
  it('only keeps it when it is on', () => {
    const data = createInitialData();

    const reduced = setReduceMotion(data, true);

    expect(reduced.reduceMotion).toBe(true);
    expect(setReduceMotion(reduced, false)).toEqual(data);
    expect(data).toEqual(createInitialData());
  });
});
