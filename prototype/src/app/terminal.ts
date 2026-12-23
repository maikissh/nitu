import { Injectable, effect, inject, signal, untracked } from '@angular/core';
import { Channel, invoke } from '@tauri-apps/api/core';
import { FitAddon } from '@xterm/addon-fit';
import { WebglAddon } from '@xterm/addon-webgl';
import { Terminal } from '@xterm/xterm';

import { PrototypeState } from './state';
import { bindClipboard } from './terminal-clipboard';

export interface TerminalLaunch {
  /** Sin programa se abre la shell del usuario. */
  program?: string;
  args?: string[];
  /** Vacía: la carpeta personal. */
  cwd: string;
}

export interface TerminalSession {
  readonly id: number;
  readonly cwd: string;
  /** Código de salida, cuando el proceso termina (solo o porque se cierra). */
  readonly exited: Promise<number>;
}

type PtyMessage = ArrayBuffer | { exitCode: number };

/** Confirmar cada tantos bytes procesados, para que Rust siga enviando. */
const ACK_EVERY = 64 * 1024;

/** La única terminal de la pantalla y el proceso que corre en ella. */
@Injectable({ providedIn: 'root' })
export class TerminalService {
  readonly xterm = new Terminal({
    cursorBlink: true,
    fontFamily: 'monospace',
    fontSize: 14,
    scrollback: 10000,
    theme: { background: '#16181d' },
  });
  readonly running = signal(false);

  private readonly fitAddon = new FitAddon();
  private readonly encoder = new TextEncoder();
  private readonly state = inject(PrototypeState);
  /** El hueco donde está abierta, cuando ya lo está. */
  private readonly host = signal<HTMLElement | null>(null);
  private webgl: WebglAddon | null = null;
  private session: TerminalSession | null = null;
  /** Abrir y cerrar van de uno en uno. */
  private queue: Promise<unknown> = Promise.resolve();

  constructor() {
    this.xterm.loadAddon(this.fitAddon);
    this.xterm.onData((data) => this.write(data));
    // Algunos informes de ratón no son UTF-8: un byte por carácter.
    this.xterm.onBinary((data) => this.send(Array.from(data, (c) => c.charCodeAt(0))));
    this.xterm.onResize(({ cols, rows }) => {
      if (this.session) {
        void invoke('pty_resize', { id: this.session.id, cols, rows });
      }
    });
    // Sigue a la casilla «WebGL».
    effect(() => {
      const wanted = this.state.webgl();
      if (this.host()) {
        untracked(() => this.setWebgl(wanted));
      }
    });
  }

  attach(host: HTMLElement): void {
    this.xterm.open(host);
    bindClipboard(this.xterm, host, (data) => this.write(data));
    this.host.set(host);
    this.fit();
  }

  /** Ajusta columnas y filas al hueco. Oculta no mide nada. */
  fit(): void {
    const host = untracked(this.host);
    if (host && host.clientWidth > 0 && host.clientHeight > 0) {
      this.fitAddon.fit();
    }
  }

  /** Cierra lo que hubiera y abre un programa en la terminal. */
  start(launch: TerminalLaunch): Promise<TerminalSession> {
    return this.enqueue(() => this.open(launch));
  }

  /** Cierra el proceso y no termina hasta que ha salido. */
  close(): Promise<void> {
    return this.enqueue(() => this.stop());
  }

  /** Como si se tecleara. */
  write(data: string): void {
    this.send(Array.from(this.encoder.encode(data)));
  }

  /** Sin WebGL, xterm.js dibuja con el DOM. */
  private setWebgl(wanted: boolean): void {
    this.webgl?.dispose();
    this.webgl = null;
    if (!wanted) {
      this.state.webglStatus.set('apagado');
    } else {
      const addon = new WebglAddon();
      try {
        this.xterm.loadAddon(addon);
        addon.onContextLoss(() => {
          this.webgl?.dispose();
          this.webgl = null;
          this.state.webglStatus.set('fallo: se perdió el contexto');
          this.fit();
        });
        this.webgl = addon;
        this.state.webglStatus.set('activo');
      } catch (error) {
        addon.dispose();
        console.error('WebGL no disponible', error);
        this.state.webglStatus.set('fallo: no disponible');
      }
    }
    // El tamaño de la celda puede cambiar con el dibujado.
    this.fit();
  }

  private send(data: number[]): void {
    if (this.session) {
      void invoke('pty_write', { id: this.session.id, data });
    }
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const result = this.queue.then(task);
    this.queue = result.catch(() => undefined);
    return result;
  }

  private async stop(): Promise<void> {
    const session = this.session;
    if (!session) {
      return;
    }
    this.session = null;
    this.running.set(false);
    await invoke('pty_close', { id: session.id });
    await session.exited;
  }

  private async open({ program, args = [], cwd }: TerminalLaunch): Promise<TerminalSession> {
    await this.stop();
    this.xterm.reset();
    this.fit();

    const { cols, rows } = this.xterm;
    let id = 0;
    let current = true;
    let unacked = 0;
    let exit!: (code: number) => void;
    const exited = new Promise<number>((resolve) => (exit = resolve));
    // La salida puede llegar antes que la respuesta con el id.
    let spawned!: () => void;
    const ready = new Promise<void>((resolve) => (spawned = resolve));

    const output = new Channel<PtyMessage>();
    output.onmessage = (message) => {
      // Lo que quede de un proceso ya sustituido o cerrado no se pinta.
      current &&= !id || this.session?.id === id;
      if (message instanceof ArrayBuffer) {
        if (!current) {
          return;
        }
        this.xterm.write(new Uint8Array(message), () => {
          unacked += message.byteLength;
          if (unacked >= ACK_EVERY) {
            const bytes = unacked;
            unacked = 0;
            void ready.then(() => invoke('pty_ack', { id, bytes }));
          }
        });
        return;
      }
      void ready.then(() => {
        exit(message.exitCode);
        if (this.session?.id === id) {
          this.session = null;
          this.running.set(false);
          this.xterm.write(`\r\n[Proceso terminado (código ${message.exitCode})]\r\n`);
        }
      });
    };

    try {
      const response = await invoke<{ id: number; cwd: string }>('pty_spawn', {
        options: { program, args, cwd, cols, rows },
        output,
      });
      id = response.id;
      const session = { id, cwd: response.cwd, exited };
      this.session = session;
      this.running.set(true);
      spawned();
      // Por si el hueco cambió mientras se abría.
      if (this.xterm.cols !== cols || this.xterm.rows !== rows) {
        void invoke('pty_resize', { id, cols: this.xterm.cols, rows: this.xterm.rows });
      }
      return session;
    } catch (error) {
      this.xterm.write(`\x1b[31m${String(error)}\x1b[0m\r\n`);
      throw error;
    }
  }
}
