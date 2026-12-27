import { formatBadgeCount } from './badge-counts';

describe('formatBadgeCount', () => {
  it('writes nothing for zero and stops at 99', () => {
    expect(formatBadgeCount(0)).toBe('');
    expect(formatBadgeCount(99)).toBe('99');
    expect(formatBadgeCount(100)).toBe('99+');
  });
});
