import { Injectable, computed, inject, signal } from '@angular/core';

import { DataStore } from '../../../data/data-store';
import { agentToSendTo, findTerminal, isAgentTab } from '../../../data/projects/workspace/tabs';
import { findProject } from '../../../data/projects/list/projects';
import { findAgent } from '../../../data/terminals/agents/agents';
import { AgentStates } from './agent-states';
import { TerminalSessions } from './terminal-sessions';

const READY_CHECK_MS = 100;
const READY_TIMEOUT_MS = 30_000;
const AFTER_ANSWER_MS = 1000;
const NOTICE_MS = 5000;

interface Unsent {
  notice: string;
  text: string;
}

@Injectable({ providedIn: 'root' })
export class AgentSending {
  private readonly store = inject(DataStore);
  private readonly sessions = inject(TerminalSessions);
  private readonly states = inject(AgentStates);
  private readonly noticeState = signal<string | null>(null);
  private readonly unsentState = signal<readonly Unsent[]>([]);
  private noticeTimer: ReturnType<typeof setTimeout> | undefined;
  private attempt = 0;

  readonly notice = computed(() => this.noticeState() ?? this.unsentState()[0]?.notice ?? null);
  readonly unsent = computed(() =>
    this.noticeState() === null ? (this.unsentState()[0]?.text ?? null) : null,
  );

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
      await pause();
    }
  }

  async sendToTab(project: string, id: string, message: string): Promise<void> {
    const tab = findTerminal(this.store.projects(), project, id);
    const name = tab && isAgentTab(tab) ? findAgent(tab.agent)!.name : 'El agente';
    let deadline: number | null = null;
    let answeredAt = 0;
    while (true) {
      const current = findTerminal(this.store.projects(), project, id);
      if (!current || !isAgentTab(current)) {
        this.keep(`${name} ya no está abierto y no se ha pegado el texto.`, message);
        return;
      }
      const session = this.sessions.find(id);
      const asking = this.states.isWaitingForAnswer(id);
      if (asking) {
        answeredAt = Infinity;
      } else if (answeredAt === Infinity) {
        answeredAt = Date.now() + AFTER_ANSWER_MS;
      }
      if (!asking && Date.now() >= answeredAt && session?.paste(message)) {
        return;
      }
      if (session) {
        deadline ??= Date.now() + READY_TIMEOUT_MS;
      }
      if (deadline !== null && Date.now() >= deadline) {
        const reason = asking ? 'tiene una pregunta o un permiso abierto' : 'no está listo';
        this.keep(`${name} ${reason} y no se ha pegado el texto.`, message);
        return;
      }
      await pause();
    }
  }

  async copyUnsent(): Promise<void> {
    const text = this.unsent();
    if (text === null) {
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      this.warn('No se ha podido copiar el texto.');
      return;
    }
    this.dismiss();
  }

  dismiss(): void {
    if (this.noticeState() === null) {
      this.unsentState.update((unsent) => unsent.slice(1));
    } else {
      clearTimeout(this.noticeTimer);
      this.noticeState.set(null);
    }
  }

  private keep(notice: string, text: string): void {
    this.unsentState.update((unsent) => [...unsent, { notice, text }]);
  }

  private warn(message: string): void {
    clearTimeout(this.noticeTimer);
    this.noticeState.set(message);
    this.noticeTimer = setTimeout(() => this.noticeState.set(null), NOTICE_MS);
  }
}

function pause(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, READY_CHECK_MS));
}
