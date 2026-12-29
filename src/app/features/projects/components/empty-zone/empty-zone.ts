import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';

import { DataStore } from '../../../../data/data-store';
import { AgentId } from '../../../../data/models';
import { offeredAgents } from '../../../../data/terminals/agents/agents';
import { Button } from '../../../../shared/button/button';
import { Icon } from '../../../../shared/icon/icon';
import { SHORTCUTS, ShortcutId, formatShortcut, systemFor } from '../../../../shared/shortcuts/shortcuts';
import { SearchRequests } from '../../../search/logic/search-requests';
import { AgentAvailability } from '../../../terminals/logic/agent-availability';
import { TerminalSessions } from '../../../terminals/logic/terminal-sessions';
import { texts } from '../../../../texts/texts';

function keysOf(id: ShortcutId): string {
  return formatShortcut(SHORTCUTS.find((shortcut) => shortcut.id === id)!, systemFor(navigator.userAgent));
}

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
  private readonly store = inject(DataStore);
  private readonly sessions = inject(TerminalSessions);
  private readonly search = inject(SearchRequests);
  private readonly availability = inject(AgentAvailability);

  protected readonly keys = { terminal: keysOf('new-terminal'), file: keysOf('find-file') };
  protected readonly failed = signal(false);
  protected readonly agents = computed(() =>
    offeredAgents(this.store.agentSettings(), this.availability.installed()),
  );

  constructor() {
    void this.availability.refresh();
  }

  protected async openTerminal(): Promise<void> {
    const project = this.store.activeProject();
    if (project) {
      this.failed.set(!(await this.sessions.openShell(project.path)));
    }
  }

  protected async openAgent(agent: AgentId): Promise<void> {
    const project = this.store.activeProject();
    if (project) {
      this.failed.set((await this.sessions.openAgent(project.path, agent)) === null);
    }
  }

  protected findFile(): void {
    this.search.mode.set('name');
  }
}
