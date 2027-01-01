import { Injectable, inject } from '@angular/core';

import { statFiles } from '../../../../data/files/contents/text-files';
import { AgentTab } from '../../../../data/models';
import { SettingsStore } from '../../../../data/store/settings-store';
import { TerminalsStore } from '../../../../data/store/terminals-store';
import { parseAgentArguments } from '../../../../data/terminals/agents/agent-arguments';
import { AgentLaunch, agentPrograms, findAgent } from '../../../../data/terminals/agents/agents';
import { openAgentProcess } from '../../../../data/terminals/session/terminal-processes';
import { failureText } from '../../../../texts/failures';
import { texts } from '../../../../texts/texts';
import { ShellStarting } from '../running/shell-starting';
import { TerminalSession } from '../screen/terminal-session';
import { OpenTerminals } from '../sessions/open-terminals';
import { AgentReports } from './agent-reports';
import { AgentStates } from './agent-states';

@Injectable({ providedIn: 'root' })
export class AgentStarting {
  private readonly settingsStore = inject(SettingsStore);
  private readonly terminalsStore = inject(TerminalsStore);
  private readonly terminals = inject(OpenTerminals);
  private readonly states = inject(AgentStates);
  private readonly reports = inject(AgentReports);
  private readonly shells = inject(ShellStarting);

  async start(session: TerminalSession, tab: AgentTab): Promise<void> {
    const { project, id } = session;
    if (this.shells.isClosing(project, tab.cwd)) {
      return;
    }
    const agent = findAgent(tab.agent)!;
    const { launch } = agent;
    const leave = (message: string | null) => {
      session.leaveAgent(message);
      this.states.forget(id);
      void this.terminalsStore.endAgent(project, id);
      void this.shells.start(session, tab.cwd);
    };
    const extra = parseAgentArguments(
      tab.agent,
      this.settingsStore.agentSettings()[tab.agent]?.args ?? '',
    );
    const failure = await session.start(
      tab.cwd,
      project,
      async (cwd, size, listeners) => {
        await this.terminals.disposing;
        this.states.forget(id);
        const conversationArgs = launch ? await this.conversationArgs(project, tab, launch) : [];
        return openAgentProcess(
          {
            programs: agentPrograms(agent),
            args: [
              ...(agent.args ?? []),
              ...('args' in extra ? extra.args : []),
              ...conversationArgs,
            ],
            agent: tab.agent,
            hook: (event) => launch && this.reports.onHook(project, id, tab.agent, launch, event),
          },
          cwd,
          size,
          listeners,
        );
      },
      () => leave(null),
      this.reports.watch(project, id, tab.agent, launch),
    );
    if (failure === null) {
      return;
    }
    const message = texts().terminals.agentOpenFailed(agent.name, failureText(failure.error));
    if (tab.hasMessages && tab.conversation) {
      session.reportKeptAgent(message);
    } else {
      leave(message);
    }
  }

  private async conversationArgs(
    project: string,
    tab: AgentTab,
    launch: AgentLaunch,
  ): Promise<string[]> {
    const saved = tab.hasMessages ? tab.conversation : undefined;
    if (saved && !(launch.conversationFile && (await isMissing(saved)))) {
      return launch.args(saved, true);
    }
    const conversation = launch.newConversation?.();
    const forgotten = tab.hasMessages ? { hasMessages: false } : {};
    await this.terminalsStore.updateAgent(project, tab.id, { conversation, ...forgotten });
    return conversation ? launch.args(conversation, false) : [];
  }
}

async function isMissing(path: string): Promise<boolean> {
  const stamps = await statFiles([path]).catch(() => null);
  return stamps?.[0]?.kind === 'missing';
}
