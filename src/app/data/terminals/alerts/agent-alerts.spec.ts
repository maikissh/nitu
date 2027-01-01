import { sendNotification } from '@tauri-apps/plugin-notification';

import {
  alertFor,
  formatAlert,
  isRepeatedAlert,
  playAlertSound,
  showSystemNotification,
} from './agent-alerts';

vi.mock('@tauri-apps/plugin-notification', () => ({ sendNotification: vi.fn() }));

describe('alertFor', () => {
  it('alerts of a new question or a finished turn that nobody sees', () => {
    expect(alertFor('working', 'asking', false)).toBe('asking');
    expect(alertFor('working', 'done', false)).toBe('done');
    expect(alertFor('working', 'done', true)).toBeNull();
    expect(alertFor('asking', 'asking', false)).toBeNull();
    expect(alertFor(null, 'working', false)).toBeNull();
    expect(alertFor('working', null, false)).toBeNull();
  });
});

describe('isRepeatedAlert', () => {
  it('quiets the same alert for ten seconds', () => {
    const last = { kind: 'done' as const, at: 1000 };

    expect(isRepeatedAlert(last, { kind: 'done', at: 10_999 })).toBe(true);
    expect(isRepeatedAlert(last, { kind: 'done', at: 11_000 })).toBe(false);
    expect(isRepeatedAlert(last, { kind: 'asking', at: 1001 })).toBe(false);
    expect(isRepeatedAlert(null, last)).toBe(false);
  });
});

describe('formatAlert', () => {
  it('names the agent, the project and what happened', () => {
    expect(formatAlert('Claude', 'web', 'asking')).toEqual({
      title: 'Claude · web',
      body: 'Tiene una pregunta',
    });
    expect(formatAlert('OpenCode', 'web', 'done').body).toBe('Ha terminado');
  });
});

describe('showSystemNotification', () => {
  const alert = { title: 'Claude · web', body: 'Ha terminado' };

  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ['Mozilla/5.0 (X11; Linux x86_64)', 'message-new-instant'],
    ['Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 'IM'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 'Ping'],
  ])('asks for a sound that exists in %s', (userAgent, sound) => {
    vi.stubGlobal('navigator', { userAgent });

    showSystemNotification(alert, true);
    expect(sendNotification).toHaveBeenLastCalledWith({ ...alert, sound });

    showSystemNotification(alert, false);
    expect(sendNotification).toHaveBeenLastCalledWith(alert);
  });
});

describe('playAlertSound', () => {
  let notes: { hz: number; start: number; stop: number; peak: number }[];
  let cut: number;

  beforeEach(() => {
    notes = [];
    cut = 0;
    vi.stubGlobal(
      'AudioContext',
      class {
        readonly currentTime = 0;
        readonly destination = {};
        readonly state = 'running';
        resume() {
          return Promise.resolve();
        }
        createGain() {
          const node = {
            peak: 0,
            gain: {
              setValueAtTime: (value: number) => (node.peak = value),
              exponentialRampToValueAtTime: () => undefined,
            },
            connect: (target: unknown) => target,
            disconnect: () => cut++,
          };
          return node;
        }
        createOscillator() {
          const heard = { hz: 0, start: 0, stop: 0, peak: 0 };
          return {
            frequency: {
              set value(hz: number) {
                heard.hz = hz;
              },
            },
            connect: (loudness: { peak: number }) => {
              notes.push(heard);
              queueMicrotask(() => (heard.peak = loudness.peak));
              return loudness;
            },
            start: (at: number) => (heard.start = at),
            stop: (at: number) => (heard.stop = at),
          };
        }
      },
    );
  });

  afterEach(() => vi.unstubAllGlobals());

  it('plays the classic sound at the volume of always when at half', async () => {
    await playAlertSound('classic', 50);

    expect(notes).toEqual([
      { hz: 660, start: 0, stop: 0.12, peak: 0.2 },
      { hz: 880, start: 0.12, stop: 0.24, peak: 0.2 },
    ]);
  });

  it('plays twice as loud at full volume, keeping each note in proportion', async () => {
    await playAlertSound('bell', 100);

    expect(notes.map(({ peak }) => peak)).toEqual([0.4, 0.4 * 0.3]);
  });

  it('plays nothing with no sound or at volume 0', async () => {
    expect(await playAlertSound('none', 50)).toBe(true);
    expect(await playAlertSound('classic', 0)).toBe(true);
    expect(notes).toEqual([]);
  });

  it('cuts the sound that is still playing', async () => {
    await playAlertSound('soft', 50);
    const before = cut;

    await playAlertSound('drop', 50);

    expect(cut).toBe(before + 1);
  });
});
