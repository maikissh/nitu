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

import { SettingsStore } from '../../../../data/store/settings-store';
import { AgentId } from '../../../../data/models';
import { AGENTS } from '../../../../data/terminals/agents/agents';
import { Button } from '../../../../shared/button/button';
import { Dialog } from '../../../../shared/dialog/dialog';
import { Icon } from '../../../../shared/icon/icon';
import { AgentAvailability } from '../../../terminals/logic/agents/agent-availability';
import { texts } from '../../../../texts/texts';

@Component({
  selector: 'nt-agents-choice',
  imports: [Button, Dialog, Icon],
  templateUrl: './agents-choice.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'agents-choice' },
})
export class AgentsChoice {
  protected readonly texts = texts;
  private readonly settingsStore = inject(SettingsStore);
  private readonly availability = inject(AgentAvailability);

  readonly canGoBack = input(false);
  readonly back = output<void>();
  readonly finished = output<void>();
  readonly settingsRequested = output<void>();

  protected readonly saveFailed = signal(false);
  protected readonly ready = computed(() => this.availability.installed() !== null);
  private readonly installed = computed(() =>
    AGENTS.filter((agent) => this.availability.installed()?.has(agent.id)).map(
      (agent) => agent.id,
    ),
  );
  protected readonly none = computed(() => this.installed().length === 0);
  private readonly chosen = linkedSignal(() =>
    this.installed().filter((id) => !this.settingsStore.agentSettings()[id]?.hidden),
  );
  protected readonly agents = computed(() =>
    AGENTS.filter(({ id }) => this.installed().includes(id)).map(({ id, name, icon }) => ({
      id,
      name,
      icon,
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
    if (this.saveFailed() || this.none()) {
      this.finished.emit();
    } else {
      await this.save(this.installed());
    }
  }

  private async save(agents: readonly AgentId[]): Promise<void> {
    const saved = await this.settingsStore.chooseAgents(agents);
    this.saveFailed.set(!saved);
    if (saved) {
      this.finished.emit();
    }
  }
}
