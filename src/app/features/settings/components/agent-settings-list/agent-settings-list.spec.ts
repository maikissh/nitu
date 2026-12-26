import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { DataStore } from '../../../../data/data-store';
import { AgentId, AgentSettings } from '../../../../data/models';
import { AgentAvailability } from '../../../terminals/logic/agent-availability';
import { SettingsDraft } from '../../logic/settings-draft';
import { AgentSettingsList } from './agent-settings-list';

describe('AgentSettingsList', () => {
  it('saves the arguments only when they are valid, and says why not', async () => {
    const saved: [AgentId, AgentSettings][] = [];
    TestBed.configureTestingModule({
      providers: [
        SettingsDraft,
        {
          provide: DataStore,
          useValue: {
            agentSettings: signal({}),
            setAgentSettings: (agent: AgentId, settings: AgentSettings) =>
              Promise.resolve(saved.push([agent, settings]) > 0),
          },
        },
        {
          provide: AgentAvailability,
          useValue: { installed: signal(null), refresh: () => Promise.resolve() },
        },
      ],
    });
    const fixture = TestBed.createComponent(AgentSettingsList);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const field = element.querySelector<HTMLInputElement>('input:not([type="checkbox"])')!;

    async function write(text: string): Promise<void> {
      field.value = text;
      field.dispatchEvent(new Event('input'));
      field.dispatchEvent(new Event('change'));
      await fixture.whenStable();
      await TestBed.inject(SettingsDraft).apply();
    }

    await write('--resume abc');

    expect(saved).toEqual([]);
    expect(element.textContent).toContain('lo pone Nitu');

    await write('  --verbose  ');

    expect(saved).toEqual([['claude', { args: '--verbose' }]]);
    expect(element.textContent).not.toContain('lo pone Nitu');
  });
});
