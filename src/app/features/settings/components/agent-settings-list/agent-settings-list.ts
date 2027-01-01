import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';

import { SettingsStore } from '../../../../data/store/settings-store';
import { AgentId } from '../../../../data/models';
import { parseAgentArguments } from '../../../../data/terminals/agents/agent-arguments';
import { AGENTS, agentCommand } from '../../../../data/terminals/agents/agents';
import { openWebLink } from '../../../../data/terminals/session/web-links';
import { Icon } from '../../../../shared/icon/icon';
import { texts } from '../../../../texts/texts';
import { AgentAvailability } from '../../../terminals/logic/agents/agent-availability';
import { SettingsDraft } from '../../logic/settings-draft';

@Component({
  selector: 'nt-agent-settings-list',
  imports: [Icon],
  templateUrl: './agent-settings-list.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'l-flex l-flex--column l-flex--gap-6' },
})
export class AgentSettingsList {
  private readonly settingsStore = inject(SettingsStore);
  private readonly draft = inject(SettingsDraft);
  private readonly availability = inject(AgentAvailability);
  private readonly rejected = signal<Partial<Record<AgentId, string>>>({});

  private readonly advanced = signal<Partial<Record<AgentId, boolean>>>({});

  protected readonly texts = texts;
  protected readonly issuesUrl = 'https://github.com/maikissh/nitu/issues';
  protected readonly contactUrl = 'https://x.com/ilymaiki';
  protected readonly checking = computed(() => this.availability.installed() === null);
  protected readonly installed = computed(() => {
    const settings = this.settingsStore.agentSettings();
    const found = this.availability.installed();
    return AGENTS.filter(({ id }) => found === null || found.has(id)).map((agent) => ({
      id: agent.id,
      name: agent.name,
      icon: agent.icon,
      command: agentCommand(agent),
      shown: !this.draft.read(`agent.${agent.id}.hidden`, !!settings[agent.id]?.hidden),
      args: this.draft.read(`agent.${agent.id}.args`, settings[agent.id]?.args ?? ''),
      error: this.errorOf(agent.id),
      advanced: !!this.advanced()[agent.id],
    }));
  });

  protected readonly missing = computed(() => {
    const found = this.availability.installed();
    return found === null
      ? []
      : AGENTS.filter(({ id }) => !found.has(id)).map((agent) => ({ ...agent, command: agentCommand(agent) }));
  });

  constructor() {
    void this.availability.refresh();
    inject(DestroyRef).onDestroy(() =>
      AGENTS.forEach(({ id }) => this.draft.block(`agent.${id}.args`, false)),
    );
  }

  protected openWebsite(event: Event, web: string): void {
    event.preventDefault();
    void openWebLink(web).catch(() => undefined);
  }

  protected chooseShown(agent: AgentId, shown: boolean): void {
    const hidden = !shown;
    this.draft.stage(`agent.${agent}.hidden`, hidden, !!this.settingsStore.agentSettings()[agent]?.hidden, () =>
      this.settingsStore.setAgentSettings(agent, { hidden }),
    );
  }

  protected chooseArgs(agent: AgentId, text: string): void {
    const valid = !('error' in parseAgentArguments(agent, text.trim()));
    const key = `agent.${agent}.args`;
    this.draft.block(key, !valid);
    if (!valid) {
      return;
    }
    this.rejected.update((rejected) => ({ ...rejected, [agent]: undefined }));
    this.draft.stage(key, text, this.settingsStore.agentSettings()[agent]?.args ?? '', () =>
      this.settingsStore.setAgentSettings(agent, { args: text.trim() }),
    );
  }

  protected setAdvanced(agent: AgentId, open: boolean): void {
    this.advanced.update((advanced) => ({ ...advanced, [agent]: open }));
  }

  protected keepErrorInView(event: Event, agent: AgentId): void {
    if (this.errorOf(agent) !== null) {
      event.preventDefault();
    }
  }

  protected showError(agent: AgentId, text: string): void {
    const parsed = parseAgentArguments(agent, text.trim());
    this.rejected.update((rejected) => ({ ...rejected, [agent]: 'error' in parsed ? text.trim() : undefined }));
    if ('error' in parsed) {
      this.setAdvanced(agent, true);
    }
  }

  private errorOf(agent: AgentId): string | null {
    const text = this.rejected()[agent];
    const parsed = text === undefined ? null : parseAgentArguments(agent, text);
    return parsed && 'error' in parsed ? parsed.error : null;
  }
}
