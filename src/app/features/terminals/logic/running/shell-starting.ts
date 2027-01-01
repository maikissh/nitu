import { Injectable, inject, untracked } from '@angular/core';

import { QuickCommand } from '../../../../data/models';
import { TabsStore } from '../../../../data/store/tabs-store';
import { openTerminalProcess } from '../../../../data/terminals/session/terminal-processes';
import { HeldFolders } from '../../../projects/logic/folders/held-folders';
import { TypedAgents } from '../agents/typed-agents';
import { TerminalSession } from '../screen/terminal-session';

@Injectable({ providedIn: 'root' })
export class ShellStarting {
  private readonly tabsStore = inject(TabsStore);
  private readonly typed = inject(TypedAgents);
  private readonly held = inject(HeldFolders);
  private readonly pendingCommands = new Map<string, QuickCommand>();

  runOnStart(id: string, command: QuickCommand): void {
    this.pendingCommands.set(id, command);
  }

  cancelCommand(id: string): void {
    this.pendingCommands.delete(id);
  }

  async start(session: TerminalSession, folder: string): Promise<void> {
    const { project, id } = session;
    if (this.isClosing(project, folder)) {
      return;
    }
    const started = session.start(
      folder,
      project,
      (cwd, size, listeners) => {
        this.typed.leaveClaude(id);
        return openTerminalProcess(
          cwd,
          size,
          listeners,
          (event) => this.typed.onHook(project, id, event),
          session.shell,
        );
      },
      () => void this.tabsStore.closeTab(project, id),
    );
    const command = this.pendingCommands.get(id);
    if (command) {
      this.pendingCommands.delete(id);
      void session.type(command.command, command.enter);
    }
    await started;
  }

  isClosing(project: string, folder: string): boolean {
    return untracked(() => this.held.isHeld(project) || this.held.isHeld(folder));
  }
}
