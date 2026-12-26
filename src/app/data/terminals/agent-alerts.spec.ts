import { alertFor, formatAlert, isRepeatedAlert } from './agent-alerts';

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
