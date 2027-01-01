import { Injectable, inject, signal } from '@angular/core';

import { SettingsStore } from '../../../data/store/settings-store';
import {
  GithubProblem,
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
import { WorktreeStep } from '../../projects/logic/worktrees/worktree-task';
import { AgentAvailability } from '../../terminals/logic/agents/agent-availability';
import { AgentSending } from '../../terminals/logic/agents/agent-sending';
import { TerminalSessions } from '../../terminals/logic/sessions/terminal-sessions';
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

interface Move {
  issue: Issue | null;
  problem: IssueProblem | null;
  status?: GithubProblem;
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
  private readonly settingsStore = inject(SettingsStore);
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
      return offeredAgents(this.settingsStore.agentSettings(), this.availability.installed());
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
      const { issue: started, problem } = await this.move(project, destination, issue);
      if (problem) {
        this.warn(project, problem);
      }
      if (started) {
        try {
          await this.hand(project, started, agent);
        } catch (error) {
          this.warn(project, { kind: 'external', error });
        }
      }
      void this.issues.reload();
    });
  }

  async startInWorktree(
    path: string,
    destination: IssueDestination,
    issue: Issue,
    agent: AgentId,
  ): Promise<WorktreeStep> {
    const again = () => this.startInWorktree(path, destination, issue, agent);
    const step = await this.run(issue, async (): Promise<WorktreeStep> => {
      const { issue: started, problem, status } = await this.move(path, destination, issue);
      void this.issues.reload();
      if (problem) {
        this.warn(path, problem);
      }
      if (started) {
        return this.handOver(path, started, agent, problem ? [issueProblemText(problem)] : []);
      }
      const reason = status ? texts().issues.access[status] : issueProblemText(problem!);
      return { messages: [texts().issues.notStartedInWorktree(issue.number), reason], retry: again };
    });
    return step ?? { messages: [issueProblemText({ kind: 'busy' })], retry: again };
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

  private async move(project: string, destination: IssueDestination, issue: Issue): Promise<Move> {
    try {
      const answer = await startGithubIssue(project, destination, issue.number);
      if (answer.status !== 'ready') {
        return { issue: null, problem: { kind: 'not-started', number: issue.number }, status: answer.status };
      }
      const { issue: started, warning } = answer.value;
      return { issue: started, problem: warning === null ? null : { kind: 'external', error: warning } };
    } catch (error) {
      return { issue: null, problem: { kind: 'external', error } };
    }
  }

  private async handOver(
    path: string,
    issue: Issue,
    agent: AgentId,
    warnings: readonly string[],
  ): Promise<WorktreeStep> {
    if (await this.hand(path, issue, agent).catch(() => false)) {
      return { messages: warnings, retry: null };
    }
    const retry = async (): Promise<WorktreeStep> =>
      (await this.run(issue, () => this.handOver(path, issue, agent, warnings))) ?? {
        messages: [issueProblemText({ kind: 'busy' })],
        retry,
      };
    return { messages: [...warnings, texts().projects.worktreeForm.agentNotOpened], retry };
  }

  private async hand(project: string, issue: Issue, agent: AgentId): Promise<boolean> {
    const tab = await this.sessions.openAgent(project, agent);
    if (tab === null) {
      this.warn(project, { kind: 'agent-not-opened' });
      return false;
    }
    void this.sending.sendToTab(project, tab, formatIssueMessage(issue));
    return true;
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
