import { AgentId } from '../models';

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

export function findAgent(id: unknown): Agent | null {
  return AGENTS.find((agent) => agent.id === id) ?? null;
}
