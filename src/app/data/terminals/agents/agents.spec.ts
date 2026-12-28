import { agentRunning } from './agents';

describe('agentRunning', () => {
  it('recognises an agent by the program of the command line', () => {
    expect(agentRunning('claude')?.id).toBe('claude');
    expect(agentRunning('/usr/bin/opencode --continue')?.id).toBe('opencode');
    expect(agentRunning('node /usr/bin/claude')?.id).toBe('claude');
  });

  it('ignores any other program', () => {
    expect(agentRunning('vim claude')).toBeNull();
    expect(agentRunning('codex')).toBeNull();
    expect(agentRunning(null)).toBeNull();
  });
});
