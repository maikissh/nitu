import { Channel, invoke } from '@tauri-apps/api/core';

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

export interface ClaudeHook {
  name: string;
  sessionId: string;
  tool: string | null;
  reason: string | null;
  interrupted: boolean;
  background: boolean;
}

export interface AgentProcess {
  program: string;
  args: string[];
  claudeHooks: boolean;
  hook: (event: ClaudeHook) => void;
}

export function openTerminalProcess(
  cwd: string,
  { cols, rows }: TerminalSize,
  listeners: TerminalListeners,
): Promise<number> {
  return invoke<number>('open_terminal', { cwd, cols, rows, output: outputChannel(listeners) });
}

export function openAgentProcess(
  { program, args, claudeHooks, hook }: AgentProcess,
  cwd: string,
  { cols, rows }: TerminalSize,
  listeners: TerminalListeners,
): Promise<number> {
  const events = new Channel<ClaudeHook>();
  events.onmessage = hook;
  return invoke<number>('open_agent_terminal', {
    program,
    args,
    claudeHooks,
    cwd,
    cols,
    rows,
    output: outputChannel(listeners),
    events,
  });
}

export function findPrograms(programs: string[]): Promise<string[]> {
  return invoke<string[]>('find_programs', { programs });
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

export function readShellName(): Promise<string> {
  return invoke<string>('shell_name');
}
