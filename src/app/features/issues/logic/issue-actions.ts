import { Injectable, inject, signal } from '@angular/core';

import { DataStore } from '../../../data/data-store';
import {
  Issue,
  IssueDestination,
  finishGithubIssue,
  startGithubIssue,
} from '../../../data/issues/github-issues';
import { AgentId } from '../../../data/models';
import { formatIssueMessage } from '../../../data/terminals/agents/agent-message';
import { Agent, offeredAgents } from '../../../data/terminals/agents/agents';
import { AgentAvailability } from '../../terminals/logic/agent-availability';
import { AgentSending } from '../../terminals/logic/agent-sending';
import { TerminalSessions } from '../../terminals/logic/terminal-sessions';
import { ProjectIssues } from './project-issues';

export interface IssueNotice {
  project: string;
  message: string;
  needsAgent?: boolean;
}

@Injectable({ providedIn: 'root' })
export class IssueActions {
  private readonly store = inject(DataStore);
  private readonly availability = inject(AgentAvailability);
  private readonly sessions = inject(TerminalSessions);
  private readonly sending = inject(AgentSending);
  private readonly issues = inject(ProjectIssues);
  private readonly workingState = signal<string | null>(null);
  private readonly noticeState = signal<IssueNotice | null>(null);

  readonly working = this.workingState.asReadonly();
  readonly notice = this.noticeState.asReadonly();

  async findAgents(project: string, issue: Issue): Promise<Agent[]> {
    const found = await this.run(issue, async () => {
      await this.availability.refresh();
      return offeredAgents(this.store.agentSettings(), this.availability.installed());
    });
    if (found?.length === 0) {
      this.noticeState.set({
        project,
        message: 'No hay ningún agente habilitado e instalado.',
        needsAgent: true,
      });
    }
    return found ?? [];
  }

  async start(
    project: string,
    destination: IssueDestination,
    issue: Issue,
    agent: AgentId,
  ): Promise<void> {
    await this.run(issue, async () => {
      try {
        const answer = await startGithubIssue(project, destination, issue.number);
        if (answer.status !== 'ready') {
          this.warn(project, `No se ha podido empezar la issue #${issue.number}.`);
        } else {
          const { issue: started, warning } = answer.value;
          if (warning !== null) {
            this.warn(project, warning);
          }
          await this.hand(project, started, agent);
        }
      } catch (error) {
        this.warn(project, String(error));
      }
      void this.issues.reload();
    });
  }

  async openAgent(project: string, issue: Issue, agent: AgentId): Promise<void> {
    await this.run(issue, () => this.hand(project, issue, agent));
  }

  async finish(
    project: string,
    destination: IssueDestination,
    issue: Issue,
  ): Promise<string | null> {
    const failure = await this.run(issue, async () => {
      let message: string | null = null;
      try {
        const answer = await finishGithubIssue(project, destination, issue.number);
        if (answer.status !== 'ready') {
          message = `No se ha podido terminar la issue #${issue.number}. Cierra esta ventana para ver qué falta.`;
        }
      } catch (error) {
        message = String(error);
      }
      void this.issues.reload();
      return message;
    });
    return failure === undefined ? 'Hay otra acción en marcha.' : failure;
  }

  dismiss(): void {
    this.noticeState.set(null);
  }

  private async hand(project: string, issue: Issue, agent: AgentId): Promise<void> {
    const tab = await this.sessions.openAgent(project, agent);
    if (tab === null) {
      this.warn(project, 'No se ha podido abrir el agente.');
      return;
    }
    void this.sending.sendToTab(project, tab, formatIssueMessage(issue));
  }

  private warn(project: string, message: string): void {
    this.noticeState.set({ project, message });
  }

  private async run<T>(issue: Issue, work: () => Promise<T>): Promise<T | undefined> {
    if (this.workingState() !== null) {
      return undefined;
    }
    this.workingState.set(issue.url);
    this.noticeState.set(null);
    try {
      return await work();
    } finally {
      this.workingState.set(null);
    }
  }
}
