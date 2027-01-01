import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';

import { ProjectsStore } from '../../../../data/store/projects-store';
import { SettingsStore } from '../../../../data/store/settings-store';
import { AgentId, ShortcutId } from '../../../../data/models';
import { offeredAgents } from '../../../../data/terminals/agents/agents';
import { Button } from '../../../../shared/button/button';
import { Icon } from '../../../../shared/icon/icon';
import { systemFor } from '../../../../data/values/system/system';
import { formatShortcutFor } from '../../../../shared/shortcuts/shortcuts';
import { SearchRequests } from '../../../search/logic/search-requests';
import { AgentAvailability } from '../../../terminals/logic/agents/agent-availability';
import { TerminalSessions } from '../../../terminals/logic/sessions/terminal-sessions';
import { texts } from '../../../../texts/texts';

@Component({
  selector: 'nt-empty-zone',
  imports: [Button, Icon],
  templateUrl: './empty-zone.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'empty-zone',
  },
})
export class EmptyZone {
  protected readonly texts = texts;
  private readonly settingsStore = inject(SettingsStore);
  private readonly projectsStore = inject(ProjectsStore);
  private readonly sessions = inject(TerminalSessions);
  private readonly search = inject(SearchRequests);
  private readonly availability = inject(AgentAvailability);

  private readonly system = systemFor(navigator.userAgent);
  protected readonly keys = computed(() => ({
    terminal: this.keysOf('new-terminal'),
    file: this.keysOf('find-file'),
  }));
  protected readonly failed = signal(false);
  protected readonly agents = computed(() =>
    offeredAgents(this.settingsStore.agentSettings(), this.availability.installed()),
  );

  constructor() {
    void this.availability.refresh();
  }

  protected async openTerminal(): Promise<void> {
    const project = this.projectsStore.activeProject();
    if (project) {
      this.failed.set(!(await this.sessions.openShell(project.path)));
    }
  }

  protected async openAgent(agent: AgentId): Promise<void> {
    const project = this.projectsStore.activeProject();
    if (project) {
      this.failed.set((await this.sessions.openAgent(project.path, agent)) === null);
    }
  }

  private keysOf(id: ShortcutId): string {
    return formatShortcutFor(id, this.settingsStore.shortcuts(), this.system);
  }

  protected findFile(): void {
    this.search.mode.set('name');
  }
}
