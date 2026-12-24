import { compareNames } from './names';

describe('compareNames', () => {
  it('ignores case and accents and counts numbers by value', () => {
    const names = ['zeta', 'Árbol', 'v10', 'beta', 'v2'];

    expect(names.sort(compareNames)).toEqual(['Árbol', 'beta', 'v2', 'v10', 'zeta']);
  });
});
