import { Injectable, inject, signal } from '@angular/core';

import { AgentId } from '../../../../data/models';
import {
  AgentActivity,
  activityAfterClaudeHook,
  activityAfterClaudeReport,
  activityAfterInterrupt,
} from '../../../../data/terminals/agents/agent-status';
import { agentRunning } from '../../../../data/terminals/agents/agents';
import { AgentHook } from '../../../../data/terminals/session/terminal-processes';
import { TerminalSession, TypedWatcher } from '../screen/terminal-session';
import { OpenTerminals } from '../sessions/open-terminals';
import { AgentStates } from './agent-states';

export const PROGRAM_CHECK_MS = 500;

@Injectable({ providedIn: 'root' })
export class TypedAgents {
  private readonly states = inject(AgentStates);
  private readonly terminals = inject(OpenTerminals);
  private readonly typedState = signal<ReadonlyMap<string, AgentId>>(new Map());
  private readonly programChecks = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly typedClaudes = new Set<string>();

  readonly agents = this.typedState.asReadonly();

  checkProgramSoon(session: TerminalSession): void {
    if (this.programChecks.has(session.id)) {
      return;
    }
    const check = setTimeout(() => void this.checkProgram(session), PROGRAM_CHECK_MS);
    this.programChecks.set(session.id, check);
  }

  private async checkProgram(session: TerminalSession): Promise<void> {
    this.programChecks.delete(session.id);
    const { program } = await session.readState();
    if (this.terminals.find(session.id) === session) {
      const typed = session.runsAgent ? null : (agentRunning(program)?.id ?? null);
      if (this.typedState().get(session.id) === 'claude' && typed !== 'claude') {
        this.leaveClaude(session.id);
      }
      this.setTypedAgent(session.id, typed);
    }
  }

  watch(project: string, id: string): TypedWatcher {
    const update = (change: (activity: AgentActivity) => AgentActivity) => {
      if (this.typedClaudes.has(id)) {
        this.states.update(project, id, 'claude', change);
      }
    };
    return {
      interrupted: () => update((activity) => activityAfterInterrupt(activity, Date.now())),
      status: (status) => update((activity) => activityAfterClaudeReport(activity, status)),
    };
  }

  onHook(project: string, id: string, event: AgentHook): void {
    if (event.name === 'SessionEnd') {
      this.leaveClaude(id);
      return;
    }
    this.typedClaudes.add(id);
    this.states.update(project, id, 'claude', (activity) => activityAfterClaudeHook(activity, event));
  }

  leaveClaude(id: string): void {
    if (this.typedClaudes.delete(id)) {
      this.states.forget(id);
    }
  }

  private forgetProgram(id: string): void {
    clearTimeout(this.programChecks.get(id));
    this.programChecks.delete(id);
    this.setTypedAgent(id, null);
  }

  private setTypedAgent(id: string, agent: AgentId | null): void {
    if ((this.typedState().get(id) ?? null) === agent) {
      return;
    }
    this.typedState.update((typed) => {
      const next = new Map(typed);
      if (agent) {
        next.set(id, agent);
      } else {
        next.delete(id);
      }
      return next;
    });
  }

  forget(id: string): void {
    this.typedClaudes.delete(id);
    this.forgetProgram(id);
  }
}
