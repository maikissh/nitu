import { parseAgentArguments } from './agent-arguments';

describe('parseAgentArguments', () => {
  it('splits on spaces and new lines and keeps what is between quotes', () => {
    expect(parseAgentArguments('  --model  opus\n--add-dir "/home/ana/my code" \'a "b"\' ')).toEqual({
      args: ['--model', 'opus', '--add-dir', '/home/ana/my code', 'a "b"'],
    });
    expect(parseAgentArguments('--prompt="say \\"hi\\"" ""')).toEqual({
      args: ['--prompt=say "hi"', ''],
    });
    expect(parseAgentArguments('C:\\code\\a "C:\\my code"')).toEqual({
      args: ['C:\\code\\a', 'C:\\my code'],
    });
    expect(parseAgentArguments('   ')).toEqual({ args: [] });
  });

  it('rejects quotes left open', () => {
    expect(parseAgentArguments('--model "opus')).toEqual({ error: expect.any(String) });
    expect(parseAgentArguments("it's")).toEqual({ error: expect.any(String) });
  });

  it('rejects what Nitu writes to open and resume conversations', () => {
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
      expect(parseAgentArguments(text)).toEqual({ error: expect.stringContaining('Nitu') });
    }
    expect(parseAgentArguments('--sessions --verbose -v')).toHaveProperty('args');
  });
});
