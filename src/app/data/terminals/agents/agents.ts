import { AgentId, AgentSettings } from '../../models';
import { fileName } from '../../values/paths/file-paths';
import { AgentHook } from '../session/terminal-processes';
import { ProgramStatus } from '../session/program-status';
import {
  AgentActivity,
  activityAfterAntigravityHook,
  activityAfterAntigravityProgress,
  activityAfterClaudeHook,
  activityAfterClaudeReport,
  activityAfterCodexHook,
  activityAfterCopilotHook,
  activityAfterCursorHook,
  activityAfterGeminiHook,
  activityAfterGrokHook,
  activityAfterMuseHook,
  activityAfterOpenCodeReport,
  activityAfterSharedHook,
} from './agent-status';

export interface AgentLaunch {
  newConversation?: () => string;
  args: (conversation: string, resume: boolean) => string[];
  reserved: readonly string[];
  hook?: (activity: AgentActivity, hook: AgentHook) => AgentActivity;
  report?: (activity: AgentActivity, report: ProgramStatus, now: number) => AgentActivity;
  progress?: (activity: AgentActivity, state: number) => AgentActivity;
  reportedConversation?: RegExp;
  titleFromTerminal?: boolean;
  stopsOnEscape?: boolean;
  conversationFile?: boolean;
  windowsImageKey?: string;
}

export interface Agent {
  id: AgentId;
  name: string;
  program: string;
  aliases?: readonly string[];
  processNames?: readonly string[];
  packages?: readonly string[];
  requires?: readonly string[];
  args?: readonly string[];
  web: string;
  icon: Exclude<AgentId, 'opencode2'>;
  launch?: AgentLaunch;
}

const ARGUMENT = /"[^"]*"|[^\s"]+/g;
const LAUNCHER_EXTENSION = /\.(exe|cmd|bat|ps1)$/i;

const CONVERSATION_ARGS = ['--settings', '--session-id', '--resume', '--session', '-r', '-s'];

export const AGENTS: readonly Agent[] = [
  {
    id: 'claude',
    name: 'Claude',
    program: 'claude',
    packages: ['@anthropic-ai/claude-code'],
    web: 'https://code.claude.com/docs',
    icon: 'claude',
    launch: {
      newConversation: () => crypto.randomUUID(),
      args: (conversation, resume) => [resume ? '--resume' : '--session-id', conversation],
      reserved: CONVERSATION_ARGS,
      hook: activityAfterClaudeHook,
      report: activityAfterClaudeReport,
      windowsImageKey: '\x1bv',
      titleFromTerminal: true,
    },
  },
  {
    id: 'codex',
    name: 'Codex',
    program: 'codex',
    packages: ['@openai/codex'],
    web: 'https://github.com/openai/codex',
    icon: 'codex',
    launch: {
      args: (conversation) => ['resume', conversation],
      reserved: ['resume'],
      hook: activityAfterCodexHook,
    },
  },
  {
    id: 'opencode',
    name: 'OpenCode',
    program: 'opencode',
    packages: ['opencode-ai'],
    web: 'https://opencode.ai/docs/cli/',
    icon: 'opencode',
    launch: {
      newConversation: () => `ses_${crypto.randomUUID().replaceAll('-', '').slice(0, 28)}`,
      args: (conversation) => ['--session', conversation],
      reserved: CONVERSATION_ARGS,
      report: activityAfterOpenCodeReport,
      reportedConversation: /^ses_/,
    },
  },
  {
    id: 'copilot',
    name: 'GitHub Copilot',
    program: 'copilot',
    packages: ['@github/copilot'],
    web: 'https://docs.github.com/en/copilot/how-tos/set-up/install-copilot-cli',
    icon: 'copilot',
    launch: {
      newConversation: () => crypto.randomUUID(),
      args: (conversation, resume) => [
        `${resume ? '--resume' : '--session-id'}=${conversation}`,
      ],
      reserved: ['--resume', '-r', '--session-id', '--new-session-id'],
      hook: activityAfterCopilotHook,
      stopsOnEscape: true,
    },
  },
  {
    id: 'cursor',
    name: 'Cursor',
    program: 'cursor-agent',
    web: 'https://cursor.com/cli',
    icon: 'cursor',
    launch: {
      args: (conversation) => ['--resume', conversation],
      reserved: ['--resume', '--continue', 'resume', 'ls'],
      hook: activityAfterCursorHook,
    },
  },
  {
    id: 'gemini',
    name: 'Gemini',
    program: 'gemini',
    packages: ['@google/gemini-cli'],
    web: 'https://github.com/google-gemini/gemini-cli',
    icon: 'gemini',
    launch: {
      args: (conversation) => ['--resume', conversation],
      reserved: ['--resume', '-r', '--session-id'],
      hook: activityAfterGeminiHook,
      stopsOnEscape: true,
    },
  },
  {
    id: 'pi',
    name: 'Pi',
    program: 'pi',
    packages: ['@earendil-works/pi-coding-agent', '@mariozechner/pi-coding-agent'],
    web: 'https://pi.dev',
    icon: 'pi',
    launch: {
      args: (conversation) => ['--session', conversation],
      reserved: ['--session', '--resume', '-r', '--session-id'],
      hook: activityAfterSharedHook,
      conversationFile: true,
    },
  },
  {
    id: 'antigravity',
    name: 'Antigravity',
    program: 'agy',
    web: 'https://antigravity.google/docs/getting-started?tab=cli',
    icon: 'antigravity',
    launch: {
      args: (conversation) => ['--conversation', conversation],
      reserved: ['--conversation', '--continue', '-c', '--resume', '-r'],
      hook: activityAfterAntigravityHook,
      progress: activityAfterAntigravityProgress,
    },
  },
  {
    id: 'grok',
    name: 'Grok',
    program: 'grok',
    web: 'https://x.ai/cli',
    icon: 'grok',
    launch: {
      args: (conversation) => ['--resume', conversation],
      reserved: ['--resume', '-r', '--continue', '-c', '--session-id', '-s'],
      hook: activityAfterGrokHook,
    },
  },
  {
    id: 'qwen-code',
    name: 'Qwen Code',
    program: 'qwen',
    packages: ['@qwen-code/qwen-code'],
    web: 'https://github.com/QwenLM/qwen-code',
    icon: 'qwen-code',
    launch: {
      args: (conversation) => ['--resume', conversation],
      reserved: ['--resume', '-r', '--session-id'],
      hook: activityAfterSharedHook,
      stopsOnEscape: true,
    },
  },
  {
    id: 'kimi',
    name: 'Kimi',
    program: 'kimi',
    aliases: ['kimi-code'],
    web: 'https://www.kimi.com/code/docs/en/kimi-code-cli/getting-started.html',
    icon: 'kimi',
    launch: {
      args: (conversation) => ['--session', conversation],
      reserved: ['--session', '-S', '--resume', '-r', '--continue', '-c'],
      hook: activityAfterSharedHook,
    },
  },
  {
    id: 'dsh',
    name: 'DeepSeek Harness',
    program: 'dsh-tui',
    aliases: ['dst'],
    requires: ['dsh'],
    processNames: ['dsh'],
    args: ['.', '--backend=dsh'],
    web: 'https://deepseek-harness.github.io/deepseek-harness/',
    icon: 'dsh',
    launch: {
      args: (conversation) => ['--resume', conversation],
      reserved: ['--resume', '--backend', '--continue', '-c', '--session-id'],
      hook: activityAfterSharedHook,
    },
  },
  {
    id: 'zcode',
    name: 'ZCode',
    program: 'zcode',
    processNames: ['zcode-cli'],
    web: 'https://zcode.z.ai/en/docs',
    icon: 'zcode',
    launch: {
      args: (conversation) => ['--resume', conversation],
      reserved: ['--resume', '-r', '--continue', '-c'],
      hook: activityAfterSharedHook,
      stopsOnEscape: true,
    },
  },
  {
    id: 'muse',
    name: 'Muse',
    program: 'muse',
    web: 'https://dev.meta.ai/docs/muse-code',
    icon: 'muse',
    launch: {
      args: (conversation) => ['resume', conversation],
      reserved: ['resume', '--last', '--session-id'],
      hook: activityAfterMuseHook,
      stopsOnEscape: true,
    },
  },
  {
    id: 'opencode2',
    name: 'OpenCode 2',
    program: 'opencode2',
    args: ['--standalone'],
    web: 'https://opencode.ai/v2/docs/',
    icon: 'opencode',
    launch: {
      args: (conversation) => ['--session', conversation],
      reserved: ['--session', '-s'],
      hook: activityAfterSharedHook,
    },
  },
];

export function agentPrograms(agent: Agent): string[] {
  return [agent.program, ...(agent.aliases ?? [])];
}

export function agentCommand(agent: Agent): string {
  return [agent.program, ...(agent.args ?? [])].join(' ');
}

export function searchedPrograms(): string[] {
  return AGENTS.flatMap((agent) => [...agentPrograms(agent), ...(agent.requires ?? [])]);
}

export function installedAgents(found: ReadonlySet<string>): Set<AgentId> {
  const installed = AGENTS.filter(
    (agent) =>
      agentPrograms(agent).some((program) => found.has(program)) &&
      (agent.requires ?? []).every((program) => found.has(program)),
  );
  return new Set(installed.map((agent) => agent.id));
}

export function offeredAgents(
  settings: Partial<Record<AgentId, AgentSettings>>,
  installed: ReadonlySet<AgentId> | null,
): Agent[] {
  return AGENTS.filter(
    (agent) => !settings[agent.id]?.hidden && (installed === null || installed.has(agent.id)),
  );
}

export function agentRunning(commandLine: string | null): Agent | null {
  const [first = '', second = ''] = (commandLine?.match(ARGUMENT) ?? []).map((argument) =>
    argument.replaceAll('"', ''),
  );
  const program = programName(first);
  return program === 'node'
    ? (agentOfPackage(second) ?? agentNamed(fileName(second)))
    : agentNamed(program);
}

function programName(path: string): string {
  const name = fileName(path);
  return LAUNCHER_EXTENSION.test(name)
    ? name.replace(LAUNCHER_EXTENSION, '').toLowerCase()
    : name;
}

function agentOfPackage(script: string): Agent | null {
  const parts = script.split(/[\\/]+/);
  const folder = parts.lastIndexOf('node_modules');
  if (folder < 0) {
    return null;
  }
  const length = parts[folder + 1]?.startsWith('@') ? 2 : 1;
  const name = parts.slice(folder + 1, folder + 1 + length).join('/');
  return AGENTS.find((agent) => agent.packages?.includes(name)) ?? null;
}

function agentNamed(program: string): Agent | null {
  return (
    AGENTS.find((agent) =>
      [...agentPrograms(agent), ...(agent.processNames ?? [])].includes(program),
    ) ?? null
  );
}

export function findAgent(id: unknown): Agent | null {
  return AGENTS.find((agent) => agent.id === id) ?? null;
}
