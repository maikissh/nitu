import { Injectable, inject, signal } from '@angular/core';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';

import { ClaudeStatus, PrototypeState } from './state';
import { TerminalService } from './terminal';

interface Launch {
  program: string;
  args: string[];
  launch: number;
}

interface HookEvent {
  launch: number;
  name: string;
  sessionId: string;
  tool: string | null;
  transcript: string | null;
  reason: string | null;
  interrupted: boolean;
}

export interface LogEntry {
  readonly id: number;
  readonly text: string;
}

/** OSC con el que Claude cuenta su estado a la terminal. */
const PROGRAM_STATUS_OSC = 7501;
const LOG_LENGTH = 200;
/** Herramientas con las que Claude se para a preguntar. */
const QUESTION_TOOLS = ['AskUserQuestion', 'ExitPlanMode'];

function statusFor({ name, tool, interrupted }: HookEvent): ClaudeStatus | null {
  switch (name) {
    case 'PreToolUse':
      return tool && QUESTION_TOOLS.includes(tool) ? 'Esperando' : 'Trabajando';
    case 'UserPromptSubmit':
    case 'PostToolUse':
    case 'ElicitationResult':
      return 'Trabajando';
    // Si es por una interrupción, el turno ya se ha acabado.
    case 'PostToolUseFailure':
      return interrupted ? null : 'Trabajando';
    case 'PermissionRequest':
    case 'Elicitation':
      return 'Esperando';
    case 'Stop':
    case 'StopFailure':
    case 'Interrupt':
      return 'Terminado';
    default:
      return null;
  }
}

/** El Claude que corre en la terminal, su estado y el registro de lo que avisa. */
@Injectable({ providedIn: 'root' })
export class ClaudeService {
  /** El id de la conversación, para continuarla. Vacío si aún no se ha abierto ninguna. */
  readonly sessionId = signal('');
  /** El más reciente primero. */
  readonly events = signal<readonly LogEntry[]>([]);

  /** Ya se ha dicho algo en esta sesión: solo entonces hay algo que continuar. */
  readonly hasMessage = signal(false);
  /** El historial de la sesión en disco. */
  transcript = '';
  /** La carpeta en la que se abrió: solo desde ella se puede continuar. */
  cwd = '';

  private readonly state = inject(PrototypeState);
  /** Se resuelve cuando sale el Claude de la terminal; `null` si no hay ninguno. */
  private exited: Promise<number> | null = null;
  private readonly terminal = inject(TerminalService);
  private lastEntry = 0;
  /** El número del Claude abierto; 0 si no hay ninguno. */
  private launch = 0;
  /** Lo último que dijo por OSC es que está parado, esperando una respuesta. */
  private blocked = false;
  private readonly listening: Promise<unknown>;

  constructor() {
    this.listening = listen<HookEvent>('claude-hook', ({ payload }) => this.onHook(payload));
    this.terminal.xterm.parser.registerOscHandler(PROGRAM_STATUS_OSC, (data) => {
      this.log(`OSC ${PROGRAM_STATUS_OSC};${data}`);
      this.onProgramStatus(data);
      // Claude pregunta si la terminal lo admite, y basta con devolverle la pregunta.
      if (data === '?') {
        this.terminal.write(`\x1b]${PROGRAM_STATUS_OSC};?\x07`);
      }
      return true;
    });
  }

  /** Abre una conversación nueva. */
  start(): Promise<void> {
    const id = crypto.randomUUID();
    this.hasMessage.set(false);
    this.transcript = '';
    return this.open(['--session-id', id], id);
  }

  /**
   * Abre Claude en la terminal con los hooks puestos. Para continuar una conversación:
   * `open(['--resume', id], id, cwd)`. Si falla, se dice en la terminal.
   */
  async open(args: string[], sessionId: string, cwd = this.state.workdir()): Promise<void> {
    try {
      await this.listening;
      const { program, args: all, launch } = await invoke<Launch>('claude_launch', { args });
      // Antes de abrir: los avisos pueden llegar enseguida.
      this.blocked = false;
      this.launch = launch;
      this.sessionId.set(sessionId);
      const session = await this.terminal.start({
        program,
        args: all,
        cwd,
      });
      this.cwd = session.cwd;
      this.exited = session.exited;
      this.state.claudeStatus.set('Terminado');
      this.log(`Abierto (sesión ${sessionId})`);
      // También si se cierra porque se abre otra cosa en la terminal.
      void session.exited.then((code) => {
        this.log(`Proceso terminado (código ${code})`);
        if (this.exited === session.exited) {
          this.exited = null;
        }
        if (this.launch === launch) {
          this.launch = 0;
          this.state.claudeStatus.set('Cerrado');
        }
      });
    } catch (error) {
      this.launch = 0;
      this.state.claudeStatus.set('Cerrado');
      this.log(String(error));
      // Si ha fallado al abrir, la terminal ya lo dice; si no se llegó, se dice aquí.
      await this.terminal.close();
      this.terminal.xterm.reset();
      this.terminal.xterm.write(`\x1b[31m${String(error)}\x1b[0m\r\n`);
    }
  }

  /** Cierra el Claude de la terminal, si lo hay, y no termina hasta que el proceso ha salido. */
  async close(): Promise<void> {
    const exited = this.exited;
    if (exited) {
      await this.terminal.close();
      await exited;
    }
  }

  /**
   * Los estados salen de los hooks, pero ninguno avisa de que se ha concedido un permiso: hasta
   * que la herramienta acaba seguiría «Esperando». Ese paso se toma del OSC.
   */
  private onProgramStatus(data: string): void {
    if (data.startsWith('state=blocked')) {
      this.blocked = true;
    } else if (data.startsWith('state=')) {
      const resumed = this.blocked && data.startsWith('state=working');
      this.blocked = false;
      if (resumed && this.state.claudeStatus() === 'Esperando') {
        this.state.claudeStatus.set('Trabajando');
      }
    }
  }

  private onHook(event: HookEvent): void {
    // Lo que llegue tarde de un Claude ya cerrado no cuenta.
    if (event.launch !== this.launch) {
      return;
    }
    // Cambia con `/clear` o `/resume`.
    if (event.sessionId && event.sessionId !== this.sessionId()) {
      this.sessionId.set(event.sessionId);
      this.hasMessage.set(false);
      this.log(`La sesión ahora es ${event.sessionId}`);
    }
    this.transcript = event.transcript ?? this.transcript;
    if (event.name === 'UserPromptSubmit') {
      this.hasMessage.set(true);
    } else if (event.name === 'SessionEnd' && ['clear', 'resume'].includes(event.reason ?? '')) {
      // Se pasa a otra sesión, de la que no se sabe nada hasta el primer mensaje.
      this.hasMessage.set(false);
    }
    this.log(event.tool ? `${event.name} · ${event.tool}` : event.name);
    const status = statusFor(event);
    if (status) {
      this.state.claudeStatus.set(status);
    }
  }

  log(text: string): void {
    const now = new Date();
    const time = `${now.toTimeString().slice(0, 8)}.${String(now.getMilliseconds()).padStart(3, '0')}`;
    const entry = { id: ++this.lastEntry, text: `${time}  ${text}` };
    this.events.update((all) => [entry, ...all].slice(0, LOG_LENGTH));
  }
}
