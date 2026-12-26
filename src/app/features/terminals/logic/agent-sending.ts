import { Injectable, inject, signal } from '@angular/core';

import { DataStore } from '../../../data/data-store';
import { agentToSendTo, findTerminal, isAgentTab } from '../../../data/projects/tabs';
import { findProject } from '../../../data/projects/projects';
import { findAgent } from '../../../data/terminals/agents';
import { AgentStates } from './agent-states';
import { TerminalSessions } from './terminal-sessions';

const READY_CHECK_MS = 100;
const READY_TIMEOUT_MS = 30_000;
const NOTICE_MS = 5000;

@Injectable({ providedIn: 'root' })
export class AgentSending {
  private readonly store = inject(DataStore);
  private readonly sessions = inject(TerminalSessions);
  private readonly states = inject(AgentStates);
  private readonly noticeState = signal<string | null>(null);
  private noticeTimer: ReturnType<typeof setTimeout> | undefined;
  private attempt = 0;

  readonly notice = this.noticeState.asReadonly();

  async send(project: string, message: string): Promise<void> {
    const attempt = ++this.attempt;
    this.noticeState.set(null);
    const found = findProject(this.store.projects(), project);
    const tab = found && agentToSendTo(found);
    if (!tab) {
      this.warn('No hay ningún agente abierto en este proyecto.');
      return;
    }
    const { id } = tab;
    const name = findAgent(tab.agent)!.name;
    const question = `${name} tiene una pregunta o un permiso abierto y no se ha pegado nada. Respóndele y vuelve a enviar.`;
    if (this.states.isWaitingForAnswer(id)) {
      this.warn(question);
      return;
    }
    if (!(await this.store.activateTab(project, id))) {
      this.warn(`No se ha podido mostrar la pestaña de ${name} y no se ha pegado nada.`);
      return;
    }
    this.sessions.focus(id);
    const deadline = Date.now() + READY_TIMEOUT_MS;
    while (attempt === this.attempt) {
      const current = findTerminal(this.store.projects(), project, id);
      if (!current || !isAgentTab(current)) {
        this.warn(`${name} se ha cerrado y no se ha pegado nada.`);
        return;
      }
      if (this.states.isWaitingForAnswer(id)) {
        this.warn(question);
        return;
      }
      if (this.sessions.find(id)?.paste(message)) {
        this.sessions.focus(id);
        return;
      }
      if (Date.now() >= deadline) {
        this.warn(`${name} no está listo y no se ha pegado nada. Vuelve a enviarlo cuando arranque.`);
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, READY_CHECK_MS));
    }
  }

  dismiss(): void {
    clearTimeout(this.noticeTimer);
    this.noticeState.set(null);
  }

  private warn(message: string): void {
    clearTimeout(this.noticeTimer);
    this.noticeState.set(message);
    this.noticeTimer = setTimeout(() => this.noticeState.set(null), NOTICE_MS);
  }
}
