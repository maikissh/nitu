import { Delay } from './delay';

describe('Delay', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('runs only the last task, after the wait', () => {
    const ran: string[] = [];
    const delay = new Delay(100);

    delay.start(() => ran.push('first'));
    delay.start(() => ran.push('second'));
    vi.advanceTimersByTime(100);

    expect(ran).toEqual(['second']);
  });

  it('runs nothing after stopping', () => {
    const ran: string[] = [];
    const delay = new Delay(100);

    delay.start(() => ran.push('first'));
    delay.stop();
    vi.advanceTimersByTime(100);

    expect(ran).toEqual([]);
  });
});
