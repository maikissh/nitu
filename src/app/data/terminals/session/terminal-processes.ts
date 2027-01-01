import { Channel, invoke } from '@tauri-apps/api/core';

import { AgentId, TerminalShell } from '../../models';

export interface TerminalSize {
  cols: number;
  rows: number;
}

export interface TerminalProcessState {
  busy: boolean | null;
  program: string | null;
  folder: string | null;
}

export interface TerminalListeners {
  output: (bytes: Uint8Array) => void;
  exited: () => void;
}

export interface AgentHook {
  name: string;
  sessionId: string;
  tool: string | null;
  reason: string | null;
  kind: string | null;
  status: string | null;
  interrupted: boolean;
  fatal: boolean;
  background: boolean;
  subagent: boolean;
}

export interface AgentProcess {
  programs: string[];
  args: string[];
  agent: AgentId;
  hook: (event: AgentHook) => void;
}

export function openTerminalProcess(
  cwd: string,
  { cols, rows }: TerminalSize,
  listeners: TerminalListeners,
  hook: (event: AgentHook) => void,
  shell?: TerminalShell,
): Promise<number> {
  return invoke<number>('open_terminal', {
    cwd,
    cols,
    rows,
    output: outputChannel(listeners),
    events: hookChannel(hook),
    ...(shell ? { shell } : {}),
  });
}

export function openAgentProcess(
  { programs, args, agent, hook }: AgentProcess,
  cwd: string,
  { cols, rows }: TerminalSize,
  listeners: TerminalListeners,
): Promise<number> {
  return invoke<number>('open_agent_terminal', {
    programs,
    args,
    agent,
    cwd,
    cols,
    rows,
    output: outputChannel(listeners),
    events: hookChannel(hook),
  });
}

export function removeAgentSetup(agent: AgentId): Promise<void> {
  return invoke('remove_agent_setup', { agent });
}

export function findPrograms(programs: string[]): Promise<string[]> {
  return invoke<string[]>('find_programs', { programs });
}

function hookChannel(hook: (event: AgentHook) => void) {
  const events = new Channel<AgentHook>();
  events.onmessage = hook;
  return events;
}

function outputChannel({ output, exited }: TerminalListeners) {
  const channel = new Channel<ArrayBuffer | { exitCode: number }>();
  channel.onmessage = (message) => {
    if (message instanceof ArrayBuffer) {
      output(new Uint8Array(message));
    } else {
      exited();
    }
  };
  return channel;
}

export function writeTerminalProcess(id: number, data: Uint8Array): Promise<void> {
  return invoke('write_terminal', data, { headers: { 'terminal-id': String(id) } });
}

export function resizeTerminalProcess(id: number, { cols, rows }: TerminalSize): Promise<void> {
  return invoke('resize_terminal', { id, cols, rows });
}

export function acknowledgeTerminalOutput(id: number, bytes: number): Promise<void> {
  return invoke('acknowledge_terminal', { id, bytes });
}

export function readTerminalState(id: number): Promise<TerminalProcessState> {
  return invoke<TerminalProcessState>('read_terminal_state', { id });
}

export function closeTerminalProcess(id: number): Promise<void> {
  return invoke('close_terminal', { id });
}

export function readWindowsBuild(): Promise<number | null> {
  return invoke<number | null>('windows_build');
}

export function readShellName(): Promise<string> {
  return invoke<string>('shell_name');
}
