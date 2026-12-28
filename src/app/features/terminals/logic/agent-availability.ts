import { Injectable, signal } from '@angular/core';

import { WORKING_AGENTS } from '../../../data/terminals/agents/agents';
import { findPrograms } from '../../../data/terminals/session/terminal-processes';

@Injectable({ providedIn: 'root' })
export class AgentAvailability {
  private readonly installedState = signal<ReadonlySet<string> | null>(null);

  readonly installed = this.installedState.asReadonly();

  async refresh(): Promise<void> {
    const programs = WORKING_AGENTS.map((agent) => agent.program);
    const found = await findPrograms(programs).catch(() => null);
    if (found) {
      this.installedState.set(new Set(found));
    }
  }
}
