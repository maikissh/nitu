import { Theme } from '../../../models';
import { createInitialData } from '../../../storage/initial-data';
import { isTheme, setTheme } from './theme';

const data = Object.freeze(createInitialData());

describe('isTheme', () => {
  it('accepts only the known themes', () => {
    expect(['dark', 'light', 'system'].every(isTheme)).toBe(true);
    expect([undefined, null, '', 'Dark', 'blue', 1].some(isTheme)).toBe(false);
  });
});

describe('setTheme', () => {
  it('changes the theme without changing the input', () => {
    expect(setTheme(data, 'light')).toEqual({ ...createInitialData(), theme: 'light' });
    expect(data.theme).toBe('dark');
  });

  it('rejects an unknown theme', () => {
    expect(setTheme(data, 'blue' as Theme)).toBeNull();
  });
});
