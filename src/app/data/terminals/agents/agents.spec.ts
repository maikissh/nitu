import { AGENTS, agentRunning, findAgent, installedAgents, searchedPrograms } from './agents';

describe('agentRunning', () => {
  it('recognises an agent by the program of the command line', () => {
    expect(agentRunning('claude')?.id).toBe('claude');
    expect(agentRunning('/usr/bin/opencode --continue')?.id).toBe('opencode');
    expect(agentRunning('node /usr/bin/claude')?.id).toBe('claude');
  });

  it.each([
    ['claude', 'claude'],
    ['codex', 'codex'],
    ['opencode', 'opencode'],
    ['copilot', 'copilot'],
    ['cursor-agent', 'cursor'],
    ['gemini', 'gemini'],
    ['pi', 'pi'],
    ['agy', 'antigravity'],
    ['grok', 'grok'],
    ['qwen', 'qwen-code'],
    ['kimi', 'kimi'],
    ['kimi-code', 'kimi'],
    ['dsh-tui .', 'dsh'],
    ['dst', 'dsh'],
    ['dsh', 'dsh'],
    ['zcode', 'zcode'],
    ['zcode-cli', 'zcode'],
    ['muse', 'muse'],
    ['opencode2 --standalone', 'opencode2'],
    ['node /usr/bin/gemini', 'gemini'],
  ])('recognises «%s» as %s', (commandLine, id) => {
    expect(agentRunning(commandLine)?.id).toBe(id);
  });

  it.each([
    ['"C:\\Users\\Ana María\\.local\\bin\\claude.exe" --continue', 'claude'],
    ['C:\\tools\\OpenCode.EXE', 'opencode'],
    ['C:\\Users\\ana\\AppData\\Roaming\\npm\\codex.cmd', 'codex'],
    [
      '"C:\\Program Files\\nodejs\\node.exe"  "C:\\npm\\\\node_modules\\@google\\gemini-cli\\bundle\\gemini.js"',
      'gemini',
    ],
    [
      '"C:\\Program Files\\nodejs\\node.exe" C:\\npm/node_modules/@anthropic-ai/claude-code/cli.js',
      'claude',
    ],
    ['node.exe C:\\npm\\node_modules\\@qwen-code\\qwen-code\\cli-entry.js', 'qwen-code'],
  ])('recognises the Windows command line «%s» as %s', (commandLine, id) => {
    expect(agentRunning(commandLine)?.id).toBe(id);
  });

  it.each([
    '"C:\\Program Files\\nodejs\\node.exe" C:\\web\\claude.js',
    'node.exe C:\\web\\node_modules\\vite\\bin\\vite.js',
    'node.exe',
    'C:\\Windows\\system32\\PING.EXE -n 30 claude',
  ])('takes «%s» for no agent', (commandLine) => {
    expect(agentRunning(commandLine)).toBeNull();
  });

  it('ignores any other program', () => {
    expect(agentRunning('vim claude')).toBeNull();
    expect(agentRunning('node otra-cosa.js')).toBeNull();
    expect(agentRunning(null)).toBeNull();
  });
});

describe('AGENTS', () => {
  it('lists the fifteen agents, all with a way to resume', () => {
    expect(AGENTS).toHaveLength(15);
    expect(AGENTS.filter((agent) => !agent.launch)).toEqual([]);
    expect(new Set(AGENTS.map((agent) => agent.id)).size).toBe(15);
  });

  it.each([
    ['dsh', ['--resume', 'x']],
    ['zcode', ['--resume', 'x']],
    ['muse', ['resume', 'x']],
  ])('resumes %s with %o', (id, args) => {
    expect(findAgent(id)?.launch?.args('x', true)).toEqual(args);
  });
});

describe('installedAgents', () => {
  it('does not count DeepSeek Harness without dsh', () => {
    expect(installedAgents(new Set(['dsh-tui'])).has('dsh')).toBe(false);
    expect(installedAgents(new Set(['dsh'])).has('dsh')).toBe(false);
    expect(installedAgents(new Set(['dsh-tui', 'dsh'])).has('dsh')).toBe(true);
  });

  it('counts an agent found by one of its other names', () => {
    expect([...installedAgents(new Set(['kimi-code']))]).toEqual(['kimi']);
    expect([...installedAgents(new Set(['dst', 'dsh']))]).toEqual(['dsh']);
  });
});

describe('searchedPrograms', () => {
  it('asks for every name and every program an agent needs', () => {
    expect(searchedPrograms()).toEqual(
      expect.arrayContaining(['cursor-agent', 'agy', 'kimi', 'kimi-code', 'dsh-tui', 'dst', 'dsh']),
    );
  });
});
