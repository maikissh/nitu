import { Terminal } from '@xterm/xterm';

import { folderExists } from '../../../../data/projects/folders/project-folders';
import {
  TerminalListeners,
  TerminalProcessState,
  TerminalSize,
  acknowledgeTerminalOutput,
  closeTerminalProcess,
  readTerminalState,
  resizeTerminalProcess,
  writeTerminalProcess,
} from '../../../../data/terminals/session/terminal-processes';

const ACK_EVERY = 64 * 1024;

export type OpenProcess = (
  cwd: string,
  size: TerminalSize,
  listeners: TerminalListeners,
) => Promise<number>;

export interface ProcessHost {
  xterm: Terminal;
  outputSeen: () => void;
  written: () => void;
  writeFailed: (error: unknown) => void;
}

export class TerminalProcess {
  private process: number | null = null;
  private early: Uint8Array[] | null = null;
  private starting = false;
  private disposed = false;
  private lastOutputAt = 0;

  constructor(private readonly host: ProcessHost) {}

  get id(): number | null {
    return this.process;
  }

  get running(): boolean {
    return this.process !== null || this.starting;
  }

  get outputAt(): number {
    return this.lastOutputAt;
  }

  async start(
    folder: string,
    fallback: string,
    open: OpenProcess,
    exited: () => void,
    prepare: () => void,
  ): Promise<{ error: unknown } | null> {
    if (this.process !== null || this.starting || this.disposed) {
      return null;
    }
    this.starting = true;
    this.early = [];
    this.lastOutputAt = 0;
    prepare();
    try {
      const cwd = (await folderExists(folder).catch(() => false)) ? folder : fallback;
      const { cols, rows } = this.host.xterm;
      let unacknowledged = 0;
      let opened!: (id: number) => void;
      const ready = new Promise<number>((resolve) => (opened = resolve));
      const id = await open(
        cwd,
        { cols, rows },
        {
          output: (bytes) => {
            if (this.disposed) {
              return;
            }
            this.lastOutputAt = Date.now();
            this.host.outputSeen();
            this.host.xterm.write(bytes, () => {
              unacknowledged += bytes.length;
              if (unacknowledged >= ACK_EVERY) {
                const read = unacknowledged;
                unacknowledged = 0;
                void ready.then((id) => acknowledgeTerminalOutput(id, read));
              }
            });
          },
          exited: () =>
            void ready.then(() => {
              this.process = null;
              if (!this.disposed) {
                exited();
              }
            }),
        },
      );
      if (this.disposed) {
        await closeTerminalProcess(id);
        return null;
      }
      this.process = id;
      opened(id);
      this.sendEarly();
      if (this.host.xterm.cols !== cols || this.host.xterm.rows !== rows) {
        void resizeTerminalProcess(id, { cols: this.host.xterm.cols, rows: this.host.xterm.rows }).catch(
          () => undefined,
        );
      }
      return null;
    } catch (error) {
      return { error };
    } finally {
      this.early = null;
      this.starting = false;
    }
  }

  send(data: Uint8Array): void {
    if (this.process !== null) {
      void writeTerminalProcess(this.process, data).then(
        () => this.host.written(),
        (error) => this.host.writeFailed(error),
      );
    } else {
      this.early?.push(data);
    }
  }

  resize(size: TerminalSize): void {
    if (this.process !== null) {
      void resizeTerminalProcess(this.process, size).catch(() => undefined);
    }
  }

  readState(): Promise<TerminalProcessState> {
    if (this.process === null) {
      return Promise.resolve({ busy: false, program: null, folder: null });
    }
    return readTerminalState(this.process).catch(() => ({
      busy: null,
      program: null,
      folder: null,
    }));
  }

  detach(): number | null {
    this.disposed = true;
    const process = this.process;
    this.process = null;
    return process;
  }

  private sendEarly(): void {
    const early = this.early ?? [];
    this.early = null;
    early.forEach((data) => this.send(data));
  }
}
