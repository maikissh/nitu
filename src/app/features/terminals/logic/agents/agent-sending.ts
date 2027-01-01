import { Injectable, computed, inject, signal } from '@angular/core';

import { ProjectsStore } from '../../../../data/store/projects-store';
import { TabsStore } from '../../../../data/store/tabs-store';
import { agentToSendTo, findTerminal, isAgentTab } from '../../../../data/projects/workspace/tabs';
import { findProject } from '../../../../data/projects/list/projects';
import { findAgent } from '../../../../data/terminals/agents/agents';
import type { Texts } from '../../../../texts/es/es_index';
import { texts } from '../../../../texts/texts';
import { AgentStates } from './agent-states';
import { TerminalSessions } from '../sessions/terminal-sessions';

const READY_CHECK_MS = 100;
const READY_TIMEOUT_MS = 30_000;
const AFTER_ANSWER_MS = 1000;
const NOTICE_MS = 5000;

type Notice = (sending: Texts['terminals']['sending']) => string;

interface Unsent {
  notice: Notice;
  text: string;
}

@Injectable({ providedIn: 'root' })
export class AgentSending {
  private readonly projectsStore = inject(ProjectsStore);
  private readonly tabsStore = inject(TabsStore);
  private readonly sessions = inject(TerminalSessions);
  private readonly states = inject(AgentStates);
  private readonly noticeState = signal<Notice | null>(null);
  private readonly unsentState = signal<readonly Unsent[]>([]);
  private noticeTimer: ReturnType<typeof setTimeout> | undefined;
  private attempt = 0;

  readonly notice = computed(() => {
    const notice = this.noticeState() ?? this.unsentState()[0]?.notice;
    return notice ? notice(texts().terminals.sending) : null;
  });
  readonly unsent = computed(() =>
    this.noticeState() === null ? (this.unsentState()[0]?.text ?? null) : null,
  );

  async send(project: string, message: string): Promise<void> {
    const attempt = ++this.attempt;
    this.noticeState.set(null);
    const found = findProject(this.projectsStore.projects(), project);
    const tab = found && agentToSendTo(found);
    if (!tab) {
      this.warn((sending) => sending.noAgent);
      return;
    }
    const { id } = tab;
    const name = findAgent(tab.agent)!.name;
    const question: Notice = (sending) => sending.question(name);
    if (this.states.isWaitingForAnswer(id)) {
      this.warn(question);
      return;
    }
    if (!(await this.tabsStore.activateTab(project, id))) {
      this.warn((sending) => sending.notShown(name));
      return;
    }
    this.sessions.focus(id);
    const deadline = Date.now() + READY_TIMEOUT_MS;
    while (attempt === this.attempt) {
      const current = findTerminal(this.projectsStore.projects(), project, id);
      if (!current || !isAgentTab(current)) {
        this.warn((sending) => sending.closed(name));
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
        this.warn((sending) => sending.notReady(name));
        return;
      }
      await pause();
    }
  }

  async sendToTab(project: string, id: string, message: string): Promise<void> {
    const tab = findTerminal(this.projectsStore.projects(), project, id);
    const agent = tab && isAgentTab(tab) ? findAgent(tab.agent)!.name : null;
    let deadline: number | null = null;
    let answeredAt = 0;
    while (true) {
      const current = findTerminal(this.projectsStore.projects(), project, id);
      if (!current || !isAgentTab(current)) {
        this.keep((sending) => sending.gone(agent ?? sending.theAgent), message);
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
        this.keep((sending) => {
          const name = agent ?? sending.theAgent;
          return asking ? sending.stillAsking(name) : sending.stillNotReady(name);
        }, message);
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
      this.warn((sending) => sending.notCopied);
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

  private keep(notice: Notice, text: string): void {
    this.unsentState.update((unsent) => [...unsent, { notice, text }]);
  }

  private warn(notice: Notice): void {
    clearTimeout(this.noticeTimer);
    this.noticeState.set(notice);
    this.noticeTimer = setTimeout(() => this.noticeState.set(null), NOTICE_MS);
  }
}

function pause(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, READY_CHECK_MS));
}
