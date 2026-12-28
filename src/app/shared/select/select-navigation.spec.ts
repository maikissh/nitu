import { findSelectOption, stepSelectOption } from './select-navigation';

const options = [
  { value: 'a', label: 'Árbol' },
  { value: 'b', label: 'DejaVu Sans Mono' },
  { value: 'c', label: 'DM Mono', disabled: true },
  { value: 'd', label: 'Droid Sans Mono' },
  { value: 'e', label: 'Hack' },
];

describe('stepSelectOption', () => {
  it('moves over the disabled options and stops at the ends', () => {
    expect(stepSelectOption(options, 1, 1)).toBe(3);
    expect(stepSelectOption(options, 3, -1)).toBe(1);
    expect(stepSelectOption(options, 4, 1)).toBe(4);
    expect(stepSelectOption(options, 0, -1)).toBe(0);
    expect(stepSelectOption(options, 0, 10)).toBe(4);
    expect(stepSelectOption(options, -1, 1)).toBe(0);
    expect(stepSelectOption(options, options.length, -1)).toBe(4);
    expect(stepSelectOption([], -1, 1)).toBe(-1);
  });
});

describe('findSelectOption', () => {
  it('matches the start of the label without case or accents', () => {
    expect(findSelectOption(options, 'ar', 2)).toBe(0);
    expect(findSelectOption(options, 'droid s', 0)).toBe(3);
  });

  it('cycles with the same letter and skips the disabled ones', () => {
    expect(findSelectOption(options, 'd', 0)).toBe(1);
    expect(findSelectOption(options, 'd', 1)).toBe(3);
    expect(findSelectOption(options, 'dd', 3)).toBe(1);
  });

  it('finds nothing', () => {
    expect(findSelectOption(options, 'z', 0)).toBeNull();
    expect(findSelectOption([], 'a', -1)).toBeNull();
  });
});
