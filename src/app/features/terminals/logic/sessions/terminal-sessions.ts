import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';

import { DataStore } from '../../../../data/data-store';
import {
  AgentId,
  AgentTab,
  QuickCommand,
  SplitDirection,
  TerminalShell,
} from '../../../../data/models';
import { statFiles } from '../../../../data/files/contents/text-files';
import {
  closeFolderProcesses,
  terminalsInFolder,
} from '../../../../data/projects/folders/folder-processes';
import { findProject } from '../../../../data/projects/list/projects';
import { findTerminal, isAgentTab } from '../../../../data/projects/workspace/tabs';
import { parseAgentArguments } from '../../../../data/terminals/agents/agent-arguments';
import {
  AgentLaunch,
  agentPrograms,
  agentRunning,
  findAgent,
} from '../../../../data/terminals/agents/agents';
import { isConversationId } from '../../../../data/terminals/agents/conversations/conversation-ids';
import { normalizeConversationTitle } from '../../../../data/terminals/agents/conversations/conversation-titles';
import {
  AgentHook,
  TerminalProcessState,
  openAgentProcess,
  openTerminalProcess,
  readShellName,
} from '../../../../data/terminals/session/terminal-processes';
import {
  AgentActivity,
  activityAfterClaudeHook,
  activityAfterClaudeReport,
  activityAfterEscape,
  activityAfterInterrupt,
} from '../../../../data/terminals/agents/agent-status';
import { failureText } from '../../../../texts/failures';
import { texts } from '../../../../texts/texts';
import { HeldFolders } from '../../../projects/logic/folders/held-folders';
import { AgentStates } from '../agents/agent-states';
import { AgentWatcher, TerminalSession, TypedWatcher } from './terminal-session';

export const PROGRAM_CHECK_MS = 500;

@Injectable({ providedIn: 'root' })
export class TerminalSessions {
  private readonly store = inject(DataStore);
  private readonly states = inject(AgentStates);
  private readonly held = inject(HeldFolders);
  private readonly sessions = new Map<string, TerminalSession>();
  private readonly shellState = signal('terminal');
  private readonly font = computed(() => ({
    font: this.store.terminalFont(),
    fontSize: this.store.terminalFontSize(),
  }));
  private readonly typedState = signal<ReadonlyMap<string, AgentId>>(new Map());
  private readonly programChecks = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly typedClaudes = new Set<string>();
  private readonly pendingCommands = new Map<string, QuickCommand>();
  private pendingFocus: string | null = null;
  private disposing: Promise<unknown> = Promise.resolve();
  private readonly restartCount = signal(0);

  readonly shell = this.shellState.asReadonly();
  readonly typedAgents = this.typedState.asReadonly();
  readonly restarts = this.restartCount.asReadonly();

  constructor() {
    void readShellName()
      .then((name) => this.shellState.set(name))
      .catch(() => undefined);
    effect(() => {
      const projects = this.store.projects();
      untracked(() => {
        for (const [id, session] of this.sessions) {
          if (!findTerminal(projects, session.project, id)) {
            this.drop(id);
            this.disposing = Promise.all([this.disposing, session.dispose()]);
          }
        }
      });
    });
    effect(() => {
      const blink = !this.store.reduceMotion();
      this.sessions.forEach((session) => session.setCursorBlink(blink));
    });
    effect(() => {
      const font = this.font();
      untracked(() => this.sessions.forEach((session) => void session.setFont(font)));
    });
    this.followTheme();
    this.store.beforeClosing(() =>
      Promise.all([...this.sessions.values()].map((session) => this.saveFolder(session))),
    );
  }

  async show(project: string, id: string, host: HTMLElement): Promise<TerminalSession | null> {
    const terminal = findTerminal(this.store.projects(), project, id);
    if (!terminal) {
      return null;
    }
    const session = this.sessions.get(id) ?? this.createSession(project, id);
    if (await session.show(host)) {
      const focused = document.activeElement;
      const idle = !focused || focused === document.body;
      const active = findProject(this.store.projects(), project)?.activeTab === id;
      if (this.pendingFocus === id || (idle && active && this.pendingFocus === null)) {
        session.focus();
        this.pendingFocus = null;
      }
      if (isAgentTab(terminal)) {
        if (!session.running) {
          void this.startAgent(session, terminal);
        }
      } else {
        void this.startShell(session, terminal.cwd);
      }
    }
    return session;
  }

  async closeFolder(folder: string): Promise<void> {
    await Promise.all([...this.sessions.values()].map((session) => session.started));
    await this.disposing;
    const inside = await terminalsInFolder(folder);
    const closing = [...this.sessions.values()].filter(
      ({ project, processId }) =>
        this.held.isHeld(project) || (processId !== null && inside.includes(processId)),
    );
    await Promise.all(closing.map((session) => this.saveFolder(session)));
    const processes = closing.flatMap((session) => {
      this.drop(session.id);
      return session.detach() ?? [];
    });
    await closeFolderProcesses(folder, processes);
  }

  restart(): void {
    this.restartCount.update((count) => count + 1);
  }

  private drop(id: string): void {
    this.sessions.delete(id);
    this.typedClaudes.delete(id);
    this.states.forget(id);
    this.forgetProgram(id);
  }

  private createSession(project: string, id: string): TerminalSession {
    const session = new TerminalSession(
      project,
      id,
      !this.store.reduceMotion(),
      untracked(this.font),
      () => untracked(this.store.shortcuts),
      findTerminal(untracked(this.store.projects), project, id)?.shell,
    );
    session.element.addEventListener('focusin', () => void this.store.useAgent(project, id));
    session.outputSeen = () => this.checkProgramSoon(session);
    session.typed = this.watchTyped(project, id);
    this.sessions.set(id, session);
    return session;
  }

  async openShell(project: string, shell?: TerminalShell): Promise<boolean> {
    const id = crypto.randomUUID();
    this.focus(id);
    return this.store.openTerminal(project, id, project, undefined, shell);
  }

  async runCommand(project: string, command: QuickCommand): Promise<boolean> {
    const id = crypto.randomUUID();
    this.pendingCommands.set(id, command);
    this.focus(id);
    const opened = await this.store.openTerminal(project, id, project, command.label);
    if (!opened) {
      this.pendingCommands.delete(id);
    }
    return opened;
  }

  async openAgent(project: string, agent: AgentId): Promise<string | null> {
    const launch = findAgent(agent)?.launch;
    const id = crypto.randomUUID();
    this.focus(id);
    const opened = await this.store.openAgent(project, id, project, {
      agent,
      ...(launch?.newConversation ? { conversation: launch.newConversation() } : {}),
    });
    return opened ? id : null;
  }

  async splitShell(project: string, zone: string, direction: SplitDirection): Promise<boolean> {
    const id = crypto.randomUUID();
    this.focus(id);
    return this.store.splitWithTerminal(project, zone, direction, crypto.randomUUID(), id);
  }

  find(id: string): TerminalSession | null {
    return this.sessions.get(id) ?? null;
  }

  hide(id: string, host: HTMLElement): void {
    const session = this.sessions.get(id);
    if (session?.element.parentElement === host) {
      session.hide();
      void this.saveFolder(session);
    }
  }

  focus(id: string): void {
    const session = this.sessions.get(id);
    if (session?.element.isConnected) {
      session.focus();
    } else {
      this.pendingFocus = id;
    }
  }

  readState(id: string): Promise<TerminalProcessState> {
    const session = this.sessions.get(id);
    return session
      ? session.readState()
      : Promise.resolve({ busy: false, program: null, folder: null });
  }

  private checkProgramSoon(session: TerminalSession): void {
    if (this.programChecks.has(session.id)) {
      return;
    }
    const check = setTimeout(() => void this.checkProgram(session), PROGRAM_CHECK_MS);
    this.programChecks.set(session.id, check);
  }

  private async checkProgram(session: TerminalSession): Promise<void> {
    this.programChecks.delete(session.id);
    const { program } = await session.readState();
    if (this.sessions.get(session.id) === session) {
      const typed = session.runsAgent ? null : (agentRunning(program)?.id ?? null);
      if (this.typedState().get(session.id) === 'claude' && typed !== 'claude') {
        this.leaveTypedClaude(session.id);
      }
      this.setTypedAgent(session.id, typed);
    }
  }

  private watchTyped(project: string, id: string): TypedWatcher {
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

  private onTypedHook(project: string, id: string, event: AgentHook): void {
    if (event.name === 'SessionEnd') {
      this.leaveTypedClaude(id);
      return;
    }
    this.typedClaudes.add(id);
    this.states.update(project, id, 'claude', (activity) => activityAfterClaudeHook(activity, event));
  }

  private leaveTypedClaude(id: string): void {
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

  private async startShell(session: TerminalSession, folder: string): Promise<void> {
    const { project, id } = session;
    if (this.isClosing(project, folder)) {
      return;
    }
    const started = session.start(
      folder,
      project,
      (cwd, size, listeners) => {
        this.leaveTypedClaude(id);
        return openTerminalProcess(
          cwd,
          size,
          listeners,
          (event) => this.onTypedHook(project, id, event),
          session.shell,
        );
      },
      () => void this.store.closeTab(project, id),
    );
    const command = this.pendingCommands.get(id);
    if (command) {
      this.pendingCommands.delete(id);
      void session.type(command.command, command.enter);
    }
    await started;
  }

  private async startAgent(session: TerminalSession, tab: AgentTab): Promise<void> {
    const { project, id } = session;
    if (this.isClosing(project, tab.cwd)) {
      return;
    }
    const agent = findAgent(tab.agent)!;
    const { launch } = agent;
    const leave = (message: string | null) => {
      session.leaveAgent(message);
      this.states.forget(id);
      void this.store.endAgent(project, id);
      void this.startShell(session, tab.cwd);
    };
    const extra = parseAgentArguments(
      tab.agent,
      this.store.agentSettings()[tab.agent]?.args ?? '',
    );
    const failure = await session.start(
      tab.cwd,
      project,
      async (cwd, size, listeners) => {
        await this.disposing;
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
            hook: (event) => launch && this.onHook(project, id, tab.agent, launch, event),
          },
          cwd,
          size,
          listeners,
        );
      },
      () => leave(null),
      this.watch(project, id, tab.agent, launch),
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

  private isClosing(project: string, folder: string): boolean {
    return untracked(() => this.held.isHeld(project) || this.held.isHeld(folder));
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
    await this.store.updateAgent(project, tab.id, { conversation, ...forgotten });
    return conversation ? launch.args(conversation, false) : [];
  }

  private watch(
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
          void this.store.updateAgent(project, id, { title });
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
          void this.store.updateAgent(project, id, {
            conversation: status.id,
            hasMessages: true,
            ...(title ? { title } : {}),
          });
        }
      },
    };
  }

  private onHook(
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
        void this.store.updateAgent(project, id, {
          conversation: event.sessionId,
          hasMessages: true,
        });
      }
    } else if (event.name !== 'SessionEnd') {
      if (!event.subagent && isConversationId(event.sessionId)) {
        void this.store.updateAgent(project, id, {
          conversation: event.sessionId,
          hasMessages: true,
        });
      }
    } else if (event.reason === 'clear' || event.reason === 'resume') {
      void this.store.updateAgent(project, id, {
        conversation: launch.newConversation?.(),
        hasMessages: false,
      });
    }
  }

  private async saveFolder(session: TerminalSession): Promise<void> {
    if (session.runsAgent) {
      return;
    }
    const { folder } = await session.readState();
    if (folder) {
      await this.store.setTerminalFolder(session.project, session.id, folder);
    }
  }

  private followTheme(): void {
    const apply = () => this.sessions.forEach((session) => session.applyTheme());
    const observer = new MutationObserver(apply);
    observer.observe(document.documentElement, { attributeFilter: ['data-theme'] });
    const light = window.matchMedia?.('(prefers-color-scheme: light)');
    light?.addEventListener('change', apply);
    inject(DestroyRef).onDestroy(() => {
      observer.disconnect();
      light?.removeEventListener('change', apply);
    });
  }
}

async function isMissing(path: string): Promise<boolean> {
  const stamps = await statFiles([path]).catch(() => null);
  return stamps?.[0]?.kind === 'missing';
}
