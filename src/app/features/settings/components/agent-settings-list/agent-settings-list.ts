import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';

import { DataStore } from '../../../../data/data-store';
import { AgentId, AgentSettings } from '../../../../data/models';
import { parseAgentArguments } from '../../../../data/terminals/agent-arguments';
import { WORKING_AGENTS } from '../../../../data/terminals/agents';
import { Icon } from '../../../../shared/icon/icon';
import { AgentAvailability } from '../../../terminals/logic/agent-availability';

@Component({
  selector: 'nt-agent-settings-list',
  imports: [Icon],
  templateUrl: './agent-settings-list.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'l-flex l-flex--column l-flex--gap-3' },
})
export class AgentSettingsList {
  private readonly store = inject(DataStore);
  private readonly availability = inject(AgentAvailability);
  private readonly errors = signal<Partial<Record<AgentId, string>>>({});

  protected readonly saveFailed = signal(false);
  protected readonly agents = computed(() => {
    const settings = this.store.agentSettings();
    const installed = this.availability.installed();
    return WORKING_AGENTS.map(({ id, name, icon, program }) => ({
      id,
      name,
      icon,
      state: installed === null ? 'Comprobando…' : installed.has(program) ? 'Instalado' : 'No instalado',
      shown: !settings[id]?.hidden,
      args: settings[id]?.args ?? '',
      error: this.errors()[id] ?? null,
    }));
  });

  constructor() {
    void this.availability.refresh();
  }

  protected chooseShown(agent: AgentId, shown: boolean): Promise<void> {
    return this.save(agent, { hidden: !shown });
  }

  protected chooseArgs(agent: AgentId, text: string): Promise<void> {
    const args = text.trim();
    const parsed = parseAgentArguments(args);
    this.errors.update((errors) => ({ ...errors, [agent]: 'error' in parsed ? parsed.error : undefined }));
    return 'error' in parsed ? Promise.resolve() : this.save(agent, { args });
  }

  private async save(agent: AgentId, settings: AgentSettings): Promise<void> {
    this.saveFailed.set(!(await this.store.setAgentSettings(agent, settings)));
  }
}
