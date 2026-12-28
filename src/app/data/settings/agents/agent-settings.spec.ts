import { createInitialData } from '../../storage/initial-data';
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
  it('hides the working agents not chosen and keeps their arguments', () => {
    const data = setAgentSettings(createInitialData(), 'opencode', { args: '--x' });
    const chosen = chooseAgents(data, ['claude']);

    expect(chosen.agentsChosen).toBe(true);
    expect(chosen.agents).toEqual({
      claude: { hidden: false },
      opencode: { args: '--x', hidden: true },
    });
    expect(data.agentsChosen).toBeUndefined();
  });
});
