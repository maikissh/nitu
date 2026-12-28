import { verticalDirection } from './cursor-visibility';

describe('verticalDirection', () => {
  it('tells which way a key moves the cursor between lines', () => {
    expect(verticalDirection('ArrowUp')).toBe(-1);
    expect(verticalDirection('PageUp')).toBe(-1);
    expect(verticalDirection('ArrowDown')).toBe(1);
    expect(verticalDirection('PageDown')).toBe(1);
  });

  it('ignores the keys that do not', () => {
    expect(verticalDirection('ArrowLeft')).toBeNull();
    expect(verticalDirection('Home')).toBeNull();
    expect(verticalDirection('a')).toBeNull();
  });
});
