import { parseAgentArguments } from './agent-arguments';

describe('parseAgentArguments', () => {
  it('splits on spaces and new lines and keeps what is between quotes', () => {
    expect(
      parseAgentArguments('claude', '  --model  opus\n--add-dir "/home/ana/my code" \'a "b"\' '),
    ).toEqual({
      args: ['--model', 'opus', '--add-dir', '/home/ana/my code', 'a "b"'],
    });
    expect(parseAgentArguments('claude', '--prompt="say \\"hi\\"" ""')).toEqual({
      args: ['--prompt=say "hi"', ''],
    });
    expect(parseAgentArguments('claude', 'C:\\code\\a "C:\\my code"')).toEqual({
      args: ['C:\\code\\a', 'C:\\my code'],
    });
    expect(parseAgentArguments('claude', '   ')).toEqual({ args: [] });
  });

  it('rejects quotes left open', () => {
    expect(parseAgentArguments('claude', '--model "opus')).toEqual({
      error: expect.any(String),
    });
    expect(parseAgentArguments('claude', "it's")).toEqual({
      error: expect.any(String),
    });
  });

  it('rejects in Claude and OpenCode what Nitu writes to open and resume conversations', () => {
    for (const agent of ['claude', 'opencode'] as const) {
      for (const text of [
        '--resume',
        '--resume=abc',
        '--session-id x',
        '--session x',
        '--settings /a.json',
        '-r',
        '-sabc',
        '"--resume"',
      ]) {
        expect(parseAgentArguments(agent, text)).toEqual({
          error: expect.stringContaining('Nitu'),
        });
      }
      expect(parseAgentArguments(agent, '--sessions --verbose -v')).toHaveProperty('args');
    }
  });

  it('accepts in an agent what Nitu does not put on it', () => {
    expect(parseAgentArguments('codex', '-s read-only -r --resume --session x')).toHaveProperty('args');
    expect(parseAgentArguments('codex', '--standalone')).toHaveProperty('args');
    expect(parseAgentArguments('codex', 'resume --last')).toHaveProperty('error');
    expect(parseAgentArguments('dsh', '--add-dir .')).toHaveProperty('args');
  });

  it('rejects a reserved word only when it is the whole argument', () => {
    expect(parseAgentArguments('codex', 'resume')).toHaveProperty('error');
    expect(parseAgentArguments('codex', 'resumen --model resume-test resume=1')).toHaveProperty(
      'args',
    );
  });

  it('rejects what Nitu writes to open and resume each agent', () => {
    const reserved = {
      gemini: ['--resume', '-r', '--session-id=x'],
      'qwen-code': ['--resume=x', '-rabc', '--session-id'],
      copilot: ['--resume=x', '-r', '--session-id', '--new-session-id'],
      pi: ['--session', '--session-id', '--resume', '-r'],
      opencode2: ['--session', '-s'],
      cursor: ['--resume=x', '--continue', 'resume', 'ls'],
      grok: ['--resume', '-rabc', '--continue', '-c', '--session-id', '-s'],
      antigravity: ['--conversation=x', '--continue', '-c', '--resume', '-r'],
      kimi: ['--session', '-S', '--resume', '-r', '--continue', '-c'],
      dsh: ['--resume=x', '--backend', '--backend=claude', '--continue', '-c', '--session-id'],
      zcode: ['--resume=x', '-r', '--continue', '-c'],
      muse: ['resume', '--last', '--session-id=x'],
    } as const;
    for (const [agent, texts] of Object.entries(reserved)) {
      for (const text of texts) {
        expect(parseAgentArguments(agent as keyof typeof reserved, text)).toEqual({
          error: expect.stringContaining('Nitu'),
        });
      }
      expect(parseAgentArguments(agent as keyof typeof reserved, '--model x --verbose')).toHaveProperty(
        'args',
      );
    }
  });

  it('rejects the options an agent is always opened with', () => {
    expect(parseAgentArguments('opencode2', '--standalone')).toEqual({
      error: expect.stringContaining('Nitu'),
    });
  });
});
