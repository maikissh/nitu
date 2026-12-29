import { useLocale } from '../../../texts/texts';
import { compareNames } from './names';

describe('compareNames', () => {
  afterEach(() => useLocale('es'));

  it('orders by the active language', () => {
    expect(['ña', 'nz'].sort(compareNames)).toEqual(['nz', 'ña']);

    useLocale('en');
    expect(['nz', 'ña'].sort(compareNames)).toEqual(['ña', 'nz']);
  });

  it('ignores case and accents and counts numbers by value', () => {
    const names = ['zeta', 'Árbol', 'v10', 'beta', 'v2'];

    expect(names.sort(compareNames)).toEqual(['Árbol', 'beta', 'v2', 'v10', 'zeta']);
  });
});
