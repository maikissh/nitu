import { Injectable, effect, inject, untracked } from '@angular/core';

import {
  closeFolderProcesses,
  terminalsInFolder,
} from '../../../../data/projects/folders/folder-processes';
import { findTerminal } from '../../../../data/projects/workspace/tabs';
import { ProjectsStore } from '../../../../data/store/projects-store';
import { HeldFolders } from '../../../projects/logic/folders/held-folders';
import { AgentStates } from '../agents/agent-states';
import { TypedAgents } from '../agents/typed-agents';
import { SessionFolders } from '../running/session-folders';
import { OpenTerminals } from './open-terminals';

@Injectable({ providedIn: 'root' })
export class TerminalClosing {
  private readonly projectsStore = inject(ProjectsStore);
  private readonly terminals = inject(OpenTerminals);
  private readonly folders = inject(SessionFolders);
  private readonly typed = inject(TypedAgents);
  private readonly states = inject(AgentStates);
  private readonly held = inject(HeldFolders);

  constructor() {
    effect(() => {
      const projects = this.projectsStore.projects();
      untracked(() => {
        for (const session of this.terminals.all()) {
          if (!findTerminal(projects, session.project, session.id)) {
            this.drop(session.id);
            this.terminals.disposing = Promise.all([this.terminals.disposing, session.dispose()]);
          }
        }
      });
    });
  }

  async closeFolder(folder: string): Promise<void> {
    await Promise.all(this.terminals.all().map((session) => session.started));
    await this.terminals.disposing;
    const inside = await terminalsInFolder(folder);
    const closing = this.terminals
      .all()
      .filter(
        ({ project, processId }) =>
          this.held.isHeld(project) || (processId !== null && inside.includes(processId)),
      );
    await Promise.all(closing.map((session) => this.folders.save(session)));
    const processes = closing.flatMap((session) => {
      this.drop(session.id);
      return session.detach() ?? [];
    });
    await closeFolderProcesses(folder, processes);
  }

  private drop(id: string): void {
    this.terminals.remove(id);
    this.typed.forget(id);
    this.states.forget(id);
  }
}
