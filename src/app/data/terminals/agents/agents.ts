import { AgentId, AgentSettings } from '../../models';
import { fileName } from '../../values/paths/file-paths';

export interface AgentLaunch {
  newConversation: () => string;
  args: (conversation: string, resume: boolean) => string[];
  claudeHooks?: boolean;
}

export interface Agent {
  id: AgentId;
  name: string;
  program: string;
  icon: 'claude' | 'opencode' | 'bot';
  launch?: AgentLaunch;
}

export const AGENTS: readonly Agent[] = [
  {
    id: 'claude',
    name: 'Claude',
    program: 'claude',
    icon: 'claude',
    launch: {
      newConversation: () => crypto.randomUUID(),
      args: (conversation, resume) => [resume ? '--resume' : '--session-id', conversation],
      claudeHooks: true,
    },
  },
  {
    id: 'opencode',
    name: 'OpenCode',
    program: 'opencode',
    icon: 'opencode',
    launch: {
      newConversation: () => `ses_${crypto.randomUUID().replaceAll('-', '').slice(0, 28)}`,
      args: (conversation) => ['--session', conversation],
    },
  },
  { id: 'codex', name: 'ChatGPT', program: 'codex', icon: 'bot' },
  { id: 'copilot', name: 'Copilot', program: 'copilot', icon: 'bot' },
  { id: 'zcode', name: 'GLM', program: 'zcode', icon: 'bot' },
];

export const WORKING_AGENTS: readonly Agent[] = AGENTS.filter((agent) => agent.launch);

export function offeredAgents(
  settings: Partial<Record<AgentId, AgentSettings>>,
  installed: ReadonlySet<string> | null,
): Agent[] {
  return WORKING_AGENTS.filter(
    (agent) => !settings[agent.id]?.hidden && (installed === null || installed.has(agent.program)),
  );
}

export function agentRunning(commandLine: string | null): Agent | null {
  const [first = '', second = ''] = commandLine?.split(' ') ?? [];
  const program = fileName(first) === 'node' ? fileName(second) : fileName(first);
  return WORKING_AGENTS.find((agent) => agent.program === program) ?? null;
}

export function findAgent(id: unknown): Agent | null {
  return AGENTS.find((agent) => agent.id === id) ?? null;
}
