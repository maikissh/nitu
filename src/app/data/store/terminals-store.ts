import { computed, inject, Injectable } from '@angular/core';

import { QuickCommand, TabAgent, TerminalShell } from '../models';
import {
  endAgentTab,
  findTerminal,
  isAgentTab,
  openTerminalTab,
  updateAgentTab,
  useAgentTab,
} from '../projects/workspace/tabs';
import { ClaudeUsage } from '../terminals/agents/claude-usage';
import {
  deleteQuickCommand,
  duplicateQuickCommand,
  saveQuickCommand,
} from '../terminals/session/quick-commands';
import { StoreState } from './store-state';

@Injectable({ providedIn: 'root' })
export class TerminalsStore {
  private readonly state = inject(StoreState);
  readonly claudeUsage = computed(() => this.state.data().claudeUsage);
  readonly usageRemaining = computed(() => this.state.data().usageRemaining ?? false);
  readonly quickCommands = computed(() => this.state.data().quickCommands ?? []);
  readonly lastQuickCommand = computed(() => this.state.data().lastQuickCommand);

  setClaudeUsage(claudeUsage: ClaudeUsage): Promise<boolean> {
    return this.state.commit((data) => ({ ...data, claudeUsage }));
  }

  setUsageRemaining(usageRemaining: boolean): Promise<boolean> {
    return this.state.commit((data) => ({ ...data, usageRemaining }));
  }

  openAgent(project: string, id: string, cwd: string, agent: TabAgent): Promise<boolean> {
    return this.state.commit((data) => openTerminalTab(data, project, id, cwd, agent));
  }

  updateAgent(project: string, id: string, changes: Partial<TabAgent>): Promise<boolean> {
    return this.state.commit((data) => {
      const tab = findTerminal(data.projects, project, id);
      if (!tab || !isAgentTab(tab)) {
        return null;
      }
      const { conversation } = changes;
      const changed = !!conversation && conversation !== tab.conversation;
      return updateAgentTab(data, project, id, changed ? { title: undefined, ...changes } : changes);
    });
  }

  useAgent(project: string, id: string): Promise<boolean> {
    return this.state.commit((data) => useAgentTab(data, project, id));
  }

  endAgent(project: string, id: string): Promise<boolean> {
    return this.state.commit((data) => endAgentTab(data, project, id));
  }

  openTerminal(
    project: string,
    id: string,
    cwd: string,
    label?: string,
    shell?: TerminalShell,
  ): Promise<boolean> {
    return this.state.commit((data) => openTerminalTab(data, project, id, cwd, undefined, label, shell));
  }

  saveQuickCommand(command: QuickCommand): Promise<boolean> {
    return this.state.commit((data) => saveQuickCommand(data, command));
  }

  duplicateQuickCommand(id: string, newId: string): Promise<boolean> {
    return this.state.commit((data) => duplicateQuickCommand(data, id, newId));
  }

  deleteQuickCommand(id: string): Promise<boolean> {
    return this.state.commit((data) => deleteQuickCommand(data, id));
  }

  setLastQuickCommand(lastQuickCommand: string): Promise<boolean> {
    return this.state.commit((data) => ({ ...data, lastQuickCommand }));
  }
}
