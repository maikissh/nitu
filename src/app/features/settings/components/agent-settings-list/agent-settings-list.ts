import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';

import { DataStore } from '../../../../data/data-store';
import { AgentId } from '../../../../data/models';
import { parseAgentArguments } from '../../../../data/terminals/agents/agent-arguments';
import { AGENTS, WORKING_AGENTS } from '../../../../data/terminals/agents/agents';
import { Icon } from '../../../../shared/icon/icon';
import { AgentAvailability } from '../../../terminals/logic/agent-availability';
import { SettingsDraft } from '../../logic/settings-draft';
import { UpcomingSetting } from '../upcoming-setting/upcoming-setting';

@Component({
  selector: 'nt-agent-settings-list',
  imports: [Icon, UpcomingSetting],
  templateUrl: './agent-settings-list.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'l-flex l-flex--column l-flex--gap-6' },
})
export class AgentSettingsList {
  private readonly store = inject(DataStore);
  private readonly draft = inject(SettingsDraft);
  private readonly availability = inject(AgentAvailability);
  private readonly errors = signal<Partial<Record<AgentId, string>>>({});

  protected readonly upcoming = AGENTS.filter((agent) => !agent.launch);
  protected readonly agents = computed(() => {
    const settings = this.store.agentSettings();
    const installed = this.availability.installed();
    return WORKING_AGENTS.map(({ id, name, icon, program }) => ({
      id,
      name,
      icon,
      state: installed === null ? 'Comprobando…' : installed.has(program) ? 'Instalado' : 'No instalado',
      shown: !this.draft.read(`agent.${id}.hidden`, !!settings[id]?.hidden),
      args: this.draft.read(`agent.${id}.args`, settings[id]?.args ?? ''),
      error: this.errors()[id] ?? null,
    }));
  });

  constructor() {
    void this.availability.refresh();
    inject(DestroyRef).onDestroy(() =>
      WORKING_AGENTS.forEach(({ id }) => this.draft.block(`agent.${id}.args`, false)),
    );
  }

  protected chooseShown(agent: AgentId, shown: boolean): void {
    const hidden = !shown;
    this.draft.stage(`agent.${agent}.hidden`, hidden, !!this.store.agentSettings()[agent]?.hidden, () =>
      this.store.setAgentSettings(agent, { hidden }),
    );
  }

  protected chooseArgs(agent: AgentId, text: string): void {
    const valid = !('error' in parseAgentArguments(text.trim()));
    const key = `agent.${agent}.args`;
    this.draft.block(key, !valid);
    if (!valid) {
      return;
    }
    this.errors.update((errors) => ({ ...errors, [agent]: undefined }));
    this.draft.stage(key, text, this.store.agentSettings()[agent]?.args ?? '', () =>
      this.store.setAgentSettings(agent, { args: text.trim() }),
    );
  }

  protected showError(agent: AgentId, text: string): void {
    const parsed = parseAgentArguments(text.trim());
    this.errors.update((errors) => ({ ...errors, [agent]: 'error' in parsed ? parsed.error : undefined }));
  }
}
