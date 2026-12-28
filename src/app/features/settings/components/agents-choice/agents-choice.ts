import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';

import { DataStore } from '../../../../data/data-store';
import { AgentId } from '../../../../data/models';
import { WORKING_AGENTS } from '../../../../data/terminals/agents/agents';
import { Button } from '../../../../shared/button/button';
import { Dialog } from '../../../../shared/dialog/dialog';
import { Icon } from '../../../../shared/icon/icon';
import { AgentAvailability } from '../../../terminals/logic/agent-availability';

@Component({
  selector: 'nt-agents-choice',
  imports: [Button, Dialog, Icon],
  templateUrl: './agents-choice.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'agents-choice' },
})
export class AgentsChoice {
  private readonly store = inject(DataStore);
  private readonly availability = inject(AgentAvailability);

  readonly canGoBack = input(false);
  readonly back = output<void>();
  readonly finished = output<void>();

  protected readonly saveFailed = signal(false);
  protected readonly ready = computed(() => this.availability.installed() !== null);
  private readonly installed = computed(() =>
    WORKING_AGENTS.filter((agent) => this.availability.installed()?.has(agent.program)).map(
      (agent) => agent.id,
    ),
  );
  private readonly chosen = linkedSignal(() =>
    this.installed().filter((id) => !this.store.agentSettings()[id]?.hidden),
  );
  protected readonly agents = computed(() => {
    const installed = this.installed();
    const shown = installed.length
      ? WORKING_AGENTS.filter(({ id }) => installed.includes(id))
      : WORKING_AGENTS;
    return shown.map(({ id, name, icon }) => ({ id, name, icon, checked: this.chosen().includes(id) }));
  });
  protected readonly note = computed(() =>
    this.installed().length
      ? 'Estos son los agentes que tienes instalados.'
      : 'No tienes ningún agente instalado.',
  );

  constructor() {
    void this.availability.refresh();
  }

  protected toggle(agent: AgentId, checked: boolean): void {
    this.chosen.update((chosen) =>
      checked ? [...chosen, agent] : chosen.filter((other) => other !== agent),
    );
  }

  protected accept(): Promise<void> {
    return this.save(this.chosen());
  }

  protected async dismiss(): Promise<void> {
    if (this.saveFailed()) {
      this.finished.emit();
    } else {
      await this.save(this.installed());
    }
  }

  private async save(agents: readonly AgentId[]): Promise<void> {
    const saved = await this.store.chooseAgents(agents);
    this.saveFailed.set(!saved);
    if (saved) {
      this.finished.emit();
    }
  }
}
