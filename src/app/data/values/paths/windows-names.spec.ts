import { windowsFolderName } from './windows-names';

describe('windowsFolderName', () => {
  it('turns any branch into a possible folder', () => {
    const cases = [
      ['dev/x/y', 'dev-x-y'],
      ['aux', 'aux-'],
      ['AUX.fix', 'AUX-.fix'],
      ['a<b>c|d"e', 'a-b-c-d-e'],
      ['a.', 'a-'],
      ['feature/aux', 'feature-aux'],
      ['console', 'console'],
    ];
    for (const [branch, folder] of cases) {
      expect(windowsFolderName(branch)).toBe(folder);
    }
  });
});
