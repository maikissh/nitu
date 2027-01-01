import { hasSettled } from './paste-readiness';

describe('hasSettled', () => {
  const moment = { now: 10_000, outputAt: 8000, reportsStatus: false, reportedAt: null, windows: false };

  it('waits for a quiet output from a program without reports', () => {
    expect(hasSettled(moment)).toBe(true);
    expect(hasSettled({ ...moment, outputAt: 9500 })).toBe(false);
    expect(hasSettled({ ...moment, outputAt: 0 })).toBe(false);
  });

  it('waits for the first report, except on Windows', () => {
    expect(hasSettled({ ...moment, reportsStatus: true })).toBe(false);
    expect(hasSettled({ ...moment, reportsStatus: true, windows: true })).toBe(true);
  });

  it('stops waiting for silence long after the first report', () => {
    const busy = { ...moment, reportsStatus: true, outputAt: 9900 };

    expect(hasSettled({ ...busy, reportedAt: 8000 })).toBe(false);
    expect(hasSettled({ ...busy, reportedAt: 5000 })).toBe(true);
  });
});
