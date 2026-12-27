import { changesListKeyTarget } from './changes-list-keys';

describe('changesListKeyTarget', () => {
  it('moves without leaving the list', () => {
    expect(changesListKeyTarget(3, 0, 'ArrowUp')).toBe(0);
    expect(changesListKeyTarget(3, 0, 'ArrowDown')).toBe(1);
    expect(changesListKeyTarget(3, 2, 'ArrowDown')).toBe(2);
    expect(changesListKeyTarget(3, 2, 'Home')).toBe(0);
    expect(changesListKeyTarget(3, 0, 'End')).toBe(2);
    expect(changesListKeyTarget(3, 1, 'Enter')).toBe(1);
  });

  it('ignores other keys and an empty list', () => {
    expect(changesListKeyTarget(3, 0, 'a')).toBeNull();
    expect(changesListKeyTarget(3, 0, 'toString')).toBeNull();
    expect(changesListKeyTarget(0, 0, 'Enter')).toBeNull();
  });
});
