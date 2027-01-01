import { Injectable, inject } from '@angular/core';

import { AgentId } from '../../../../data/models';
import { TerminalsStore } from '../../../../data/store/terminals-store';
import {
  activityAfterEscape,
  activityAfterInterrupt,
} from '../../../../data/terminals/agents/agent-status';
import { AgentLaunch } from '../../../../data/terminals/agents/agents';
import { isConversationId } from '../../../../data/terminals/agents/conversations/conversation-ids';
import { normalizeConversationTitle } from '../../../../data/terminals/agents/conversations/conversation-titles';
import { AgentHook } from '../../../../data/terminals/session/terminal-processes';
import { AgentWatcher } from '../screen/terminal-session';
import { AgentStates } from './agent-states';

@Injectable({ providedIn: 'root' })
export class AgentReports {
  private readonly terminalsStore = inject(TerminalsStore);
  private readonly states = inject(AgentStates);

  watch(
    project: string,
    id: string,
    agent: AgentId,
    launch: AgentLaunch | undefined,
  ): AgentWatcher {
    if (!launch) {
      return {
        reportsStatus: false,
        interrupted: () => undefined,
        title: () => undefined,
        status: () => undefined,
        progress: () => undefined,
      };
    }
    const active = new Set<string>();
    return {
      reportsStatus: !!launch.report,
      windowsImageKey: launch.windowsImageKey,
      interrupted: () =>
        this.states.update(project, id, agent, (activity) =>
          launch.stopsOnEscape
            ? activityAfterEscape(activity)
            : activityAfterInterrupt(activity, Date.now()),
        ),
      title: (raw) => {
        const title = normalizeConversationTitle(raw);
        if (launch.titleFromTerminal && title) {
          void this.terminalsStore.updateAgent(project, id, { title });
        }
      },
      progress: (state) =>
        this.states.update(
          project,
          id,
          agent,
          (activity) => launch.progress?.(activity, state) ?? activity,
        ),
      status: (status) => {
        this.states.update(
          project,
          id,
          agent,
          (activity) => launch.report?.(activity, status, Date.now()) ?? activity,
        );
        if (!launch.reportedConversation || !status.id) {
          return;
        }
        if (status.state !== 'working' && status.state !== 'blocked') {
          active.delete(status.id);
          return;
        }
        active.add(status.id);
        if (active.size === 1 && launch.reportedConversation.test(status.id)) {
          const title = normalizeConversationTitle(status.title ?? '');
          void this.terminalsStore.updateAgent(project, id, {
            conversation: status.id,
            hasMessages: true,
            ...(title ? { title } : {}),
          });
        }
      },
    };
  }

  onHook(
    project: string,
    id: string,
    agent: AgentId,
    launch: AgentLaunch,
    event: AgentHook,
  ): void {
    this.states.update(
      project,
      id,
      agent,
      (activity) => launch.hook?.(activity, event) ?? activity,
    );
    if (event.name === 'SessionStart') {
      if (event.reason === 'resume' && isConversationId(event.sessionId)) {
        void this.terminalsStore.updateAgent(project, id, {
          conversation: event.sessionId,
          hasMessages: true,
        });
      }
    } else if (event.name !== 'SessionEnd') {
      if (!event.subagent && isConversationId(event.sessionId)) {
        void this.terminalsStore.updateAgent(project, id, {
          conversation: event.sessionId,
          hasMessages: true,
        });
      }
    } else if (event.reason === 'clear' || event.reason === 'resume') {
      void this.terminalsStore.updateAgent(project, id, {
        conversation: launch.newConversation?.(),
        hasMessages: false,
      });
    }
  }
}
