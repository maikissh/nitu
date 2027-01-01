import { Injectable, inject } from '@angular/core';

import { AgentId, QuickCommand, SplitDirection, TerminalShell } from '../../../../data/models';
import { TabsStore } from '../../../../data/store/tabs-store';
import { TerminalsStore } from '../../../../data/store/terminals-store';
import { findAgent } from '../../../../data/terminals/agents/agents';
import { ShellStarting } from '../running/shell-starting';
import { TerminalFocus } from './terminal-focus';

@Injectable({ providedIn: 'root' })
export class TerminalOpening {
  private readonly terminalsStore = inject(TerminalsStore);
  private readonly tabsStore = inject(TabsStore);
  private readonly terminalFocus = inject(TerminalFocus);
  private readonly shells = inject(ShellStarting);

  async openShell(project: string, shell?: TerminalShell): Promise<boolean> {
    const id = crypto.randomUUID();
    this.terminalFocus.focus(id);
    return this.terminalsStore.openTerminal(project, id, project, undefined, shell);
  }

  async runCommand(project: string, command: QuickCommand): Promise<boolean> {
    const id = crypto.randomUUID();
    this.shells.runOnStart(id, command);
    this.terminalFocus.focus(id);
    const opened = await this.terminalsStore.openTerminal(project, id, project, command.label);
    if (!opened) {
      this.shells.cancelCommand(id);
    }
    return opened;
  }

  async openAgent(project: string, agent: AgentId): Promise<string | null> {
    const launch = findAgent(agent)?.launch;
    const id = crypto.randomUUID();
    this.terminalFocus.focus(id);
    const opened = await this.terminalsStore.openAgent(project, id, project, {
      agent,
      ...(launch?.newConversation ? { conversation: launch.newConversation() } : {}),
    });
    return opened ? id : null;
  }

  async splitShell(project: string, zone: string, direction: SplitDirection): Promise<boolean> {
    const id = crypto.randomUUID();
    this.terminalFocus.focus(id);
    return this.tabsStore.splitWithTerminal(project, zone, direction, crypto.randomUUID(), id);
  }
}
