import { AgentId, AgentSettings, AppData } from '../../models';
import { WORKING_AGENTS } from '../../terminals/agents/agents';

export function setAgentSettings(
  data: AppData,
  agent: AgentId,
  settings: AgentSettings,
): AppData {
  const merged: AgentSettings = { ...data.agents?.[agent], ...settings };
  if (!merged.hidden) {
    delete merged.hidden;
  }
  if (!merged.args) {
    delete merged.args;
  }
  return { ...data, agents: { ...data.agents, [agent]: merged } };
}

export function chooseAgents(data: AppData, shown: readonly AgentId[]): AppData {
  const agents = { ...data.agents };
  for (const { id } of WORKING_AGENTS) {
    agents[id] = { ...agents[id], hidden: !shown.includes(id) };
  }
  return { ...data, agents, agentsChosen: true };
}
