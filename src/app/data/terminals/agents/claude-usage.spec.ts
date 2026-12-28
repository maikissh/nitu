import { formatDuration, parseClaudeUsage, usagePercent } from './claude-usage';

describe('claude usage', () => {
  it('shows what is used or left and starts again after the reset', () => {
    const window = { used: 23.4, resetsAt: 100 };

    expect(usagePercent(window, false, 0)).toBe(23);
    expect(usagePercent(window, true, 0)).toBe(77);
    expect(usagePercent(window, false, 100_000)).toBe(0);
  });

  it('writes the time left', () => {
    expect(formatDuration(90_000)).toBe('1 min');
    expect(formatDuration(7_500_000)).toBe('2 h 5 min');
    expect(formatDuration(450_000_000)).toBe('5 d 5 h');
  });

  it('drops what is not a reading', () => {
    expect(parseClaudeUsage({ at: 1 })).toBeNull();
    expect(parseClaudeUsage({ at: 1, fiveHour: { used: 'a', resetsAt: 2 } })).toBeNull();
    expect(parseClaudeUsage({ at: 1, fiveHour: { used: 3, resetsAt: 2 } })?.sevenDay).toBeNull();
  });
});
