import { Injectable, inject, signal } from '@angular/core';

import { AgentId, QuickCommand, SplitDirection, TerminalShell } from '../../../../data/models';
import { findProject } from '../../../../data/projects/list/projects';
import { findTerminal, isAgentTab } from '../../../../data/projects/workspace/tabs';
import { ProjectsStore } from '../../../../data/store/projects-store';
import { TerminalProcessState, readShellName } from '../../../../data/terminals/session/terminal-processes';
import { AgentStarting } from '../agents/agent-starting';
import { TypedAgents } from '../agents/typed-agents';
import { SessionCreation } from '../running/session-creation';
import { SessionFolders } from '../running/session-folders';
import { ShellStarting } from '../running/shell-starting';
import { TerminalSession } from '../screen/terminal-session';
import { OpenTerminals } from './open-terminals';
import { TerminalClosing } from './terminal-closing';
import { TerminalFocus } from './terminal-focus';
import { TerminalOpening } from './terminal-opening';

@Injectable({ providedIn: 'root' })
export class TerminalSessions {
  private readonly projectsStore = inject(ProjectsStore);
  private readonly terminals = inject(OpenTerminals);
  private readonly closing = inject(TerminalClosing);
  private readonly creation = inject(SessionCreation);
  private readonly folders = inject(SessionFolders);
  private readonly opening = inject(TerminalOpening);
  private readonly terminalFocus = inject(TerminalFocus);
  private readonly shells = inject(ShellStarting);
  private readonly agentStarting = inject(AgentStarting);
  private readonly typed = inject(TypedAgents);
  private readonly shellState = signal('terminal');
  private readonly restartCount = signal(0);

  readonly shell = this.shellState.asReadonly();
  readonly typedAgents = this.typed.agents;
  readonly restarts = this.restartCount.asReadonly();

  constructor() {
    void readShellName()
      .then((name) => this.shellState.set(name))
      .catch(() => undefined);
  }

  async show(project: string, id: string, host: HTMLElement): Promise<TerminalSession | null> {
    const terminal = findTerminal(this.projectsStore.projects(), project, id);
    if (!terminal) {
      return null;
    }
    const session = this.terminals.find(id) ?? this.creation.create(project, id);
    if (await session.show(host)) {
      const active = findProject(this.projectsStore.projects(), project)?.activeTab === id;
      this.terminalFocus.onShown(session, active);
      if (isAgentTab(terminal)) {
        if (!session.running) {
          void this.agentStarting.start(session, terminal);
        }
      } else {
        void this.shells.start(session, terminal.cwd);
      }
    }
    return session;
  }

  closeFolder(folder: string): Promise<void> {
    return this.closing.closeFolder(folder);
  }

  restart(): void {
    this.restartCount.update((count) => count + 1);
  }

  openShell(project: string, shell?: TerminalShell): Promise<boolean> {
    return this.opening.openShell(project, shell);
  }

  runCommand(project: string, command: QuickCommand): Promise<boolean> {
    return this.opening.runCommand(project, command);
  }

  openAgent(project: string, agent: AgentId): Promise<string | null> {
    return this.opening.openAgent(project, agent);
  }

  splitShell(project: string, zone: string, direction: SplitDirection): Promise<boolean> {
    return this.opening.splitShell(project, zone, direction);
  }

  find(id: string): TerminalSession | null {
    return this.terminals.find(id);
  }

  hide(id: string, host: HTMLElement): void {
    const session = this.terminals.find(id);
    if (session?.element.parentElement === host) {
      session.hide();
      void this.folders.save(session);
    }
  }

  focus(id: string): void {
    this.terminalFocus.focus(id);
  }

  readState(id: string): Promise<TerminalProcessState> {
    const session = this.terminals.find(id);
    return session
      ? session.readState()
      : Promise.resolve({ busy: false, program: null, folder: null });
  }
}
