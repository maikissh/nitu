import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  output,
  signal,
} from '@angular/core';

import { DataStore } from '../../../../data/data-store';
import { AgentId } from '../../../../data/models';
import { WORKING_AGENTS } from '../../../../data/terminals/agents';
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

  readonly finished = output<void>();

  protected readonly saveFailed = signal(false);
  protected readonly ready = computed(() => this.availability.installed() !== null);
  private readonly installed = computed(() =>
    WORKING_AGENTS.filter((agent) => this.availability.installed()?.has(agent.program)).map(
      (agent) => agent.id,
    ),
  );
  private readonly chosen = linkedSignal(() => this.installed());
  protected readonly agents = computed(() =>
    WORKING_AGENTS.map(({ id, name, icon }) => ({
      id,
      name,
      icon,
      state: this.installed().includes(id) ? 'Instalado' : 'No instalado',
      checked: this.chosen().includes(id),
    })),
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
