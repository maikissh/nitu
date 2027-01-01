import { Injectable, signal } from '@angular/core';

import { AgentId } from '../../../../data/models';
import { installedAgents, searchedPrograms } from '../../../../data/terminals/agents/agents';
import { findPrograms } from '../../../../data/terminals/session/terminal-processes';

@Injectable({ providedIn: 'root' })
export class AgentAvailability {
  private readonly installedState = signal<ReadonlySet<AgentId> | null>(null);

  readonly installed = this.installedState.asReadonly();

  async refresh(): Promise<void> {
    const found = await findPrograms(searchedPrograms()).catch(() => null);
    if (found) {
      this.installedState.set(installedAgents(new Set(found)));
    }
  }
}
