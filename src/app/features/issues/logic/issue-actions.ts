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
import { failureText } from '../../../texts/failures';
import { texts } from '../../../texts/texts';
import { AgentAvailability } from '../../terminals/logic/agent-availability';
import { AgentSending } from '../../terminals/logic/agent-sending';
import { TerminalSessions } from '../../terminals/logic/terminal-sessions';
import { ProjectIssues } from './project-issues';

export type IssueProblem =
  | { kind: 'no-agents' | 'agent-not-opened' | 'busy' }
  | { kind: 'not-started' | 'not-finished'; number: number }
  | { kind: 'external'; error: unknown };

export interface IssueNotice {
  project: string;
  problem: IssueProblem;
  needsAgent?: boolean;
}

export function issueProblemText(problem: IssueProblem): string {
  switch (problem.kind) {
    case 'no-agents':
      return texts().issues.noAgents;
    case 'agent-not-opened':
      return texts().issues.agentNotOpened;
    case 'busy':
      return texts().issues.busy;
    case 'not-started':
      return texts().issues.notStarted(problem.number);
    case 'not-finished':
      return texts().issues.notFinished(problem.number);
    case 'external':
      return failureText(problem.error);
  }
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
        problem: { kind: 'no-agents' },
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
          this.warn(project, { kind: 'not-started', number: issue.number });
        } else {
          const { issue: started, warning } = answer.value;
          if (warning !== null) {
            this.warn(project, { kind: 'external', error: warning });
          }
          await this.hand(project, started, agent);
        }
      } catch (error) {
        this.warn(project, { kind: 'external', error });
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
  ): Promise<IssueProblem | null> {
    const failure = await this.run(issue, async () => {
      let problem: IssueProblem | null = null;
      try {
        const answer = await finishGithubIssue(project, destination, issue.number);
        if (answer.status !== 'ready') {
          problem = { kind: 'not-finished', number: issue.number };
        }
      } catch (error) {
        problem = { kind: 'external', error };
      }
      void this.issues.reload();
      return problem;
    });
    return failure === undefined ? { kind: 'busy' } : failure;
  }

  dismiss(): void {
    this.noticeState.set(null);
  }

  private async hand(project: string, issue: Issue, agent: AgentId): Promise<void> {
    const tab = await this.sessions.openAgent(project, agent);
    if (tab === null) {
      this.warn(project, { kind: 'agent-not-opened' });
      return;
    }
    void this.sending.sendToTab(project, tab, formatIssueMessage(issue));
  }

  private warn(project: string, problem: IssueProblem): void {
    this.noticeState.set({ project, problem });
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
