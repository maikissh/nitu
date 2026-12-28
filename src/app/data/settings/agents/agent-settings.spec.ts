import { createInitialData } from '../../storage/initial-data';
import { AGENTS } from '../../terminals/agents/agents';
import { chooseAgents, setAgentSettings } from './agent-settings';

describe('setAgentSettings', () => {
  it('merges the change and leaves out what is empty', () => {
    const hidden = setAgentSettings(createInitialData(), 'claude', { hidden: true });
    const written = setAgentSettings(hidden, 'claude', { args: '--verbose' });

    expect(written.agents).toEqual({ claude: { hidden: true, args: '--verbose' } });
    expect(setAgentSettings(written, 'claude', { hidden: false, args: '' }).agents).toEqual({
      claude: {},
    });
    expect(hidden.agents).toEqual({ claude: { hidden: true } });
  });
});

describe('chooseAgents', () => {
  it('hides the agents not chosen and keeps their arguments', () => {
    const data = setAgentSettings(createInitialData(), 'opencode', { args: '--x' });
    const chosen = chooseAgents(data, ['claude']);

    expect(chosen.agentsChosen).toBe(true);
    expect(chosen.agents).toMatchObject({
      claude: { hidden: false },
      codex: { hidden: true },
      opencode: { args: '--x', hidden: true },
    });
    expect(Object.keys(chosen.agents!).sort()).toEqual(AGENTS.map(({ id }) => id).sort());
    expect(data.agentsChosen).toBeUndefined();
  });
});
