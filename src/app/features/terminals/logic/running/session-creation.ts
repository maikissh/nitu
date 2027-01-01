import { Injectable, inject, untracked } from '@angular/core';

import { findTerminal } from '../../../../data/projects/workspace/tabs';
import { ProjectsStore } from '../../../../data/store/projects-store';
import { SettingsStore } from '../../../../data/store/settings-store';
import { TerminalsStore } from '../../../../data/store/terminals-store';
import { TypedAgents } from '../agents/typed-agents';
import { TerminalSession } from '../screen/terminal-session';
import { OpenTerminals } from '../sessions/open-terminals';
import { TerminalAppearance } from '../sessions/terminal-appearance';

@Injectable({ providedIn: 'root' })
export class SessionCreation {
  private readonly projectsStore = inject(ProjectsStore);
  private readonly settingsStore = inject(SettingsStore);
  private readonly terminalsStore = inject(TerminalsStore);
  private readonly terminals = inject(OpenTerminals);
  private readonly appearance = inject(TerminalAppearance);
  private readonly typed = inject(TypedAgents);

  create(project: string, id: string): TerminalSession {
    const session = new TerminalSession(
      project,
      id,
      !this.settingsStore.reduceMotion(),
      untracked(this.appearance.font),
      () => untracked(this.settingsStore.shortcuts),
      findTerminal(untracked(this.projectsStore.projects), project, id)?.shell,
    );
    session.element.addEventListener('focusin', () => void this.terminalsStore.useAgent(project, id));
    session.outputSeen = () => this.typed.checkProgramSoon(session);
    session.typed = this.typed.watch(project, id);
    this.terminals.add(session);
    return session;
  }
}
