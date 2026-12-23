import { Injectable, inject, signal } from '@angular/core';
import { Channel, invoke } from '@tauri-apps/api/core';

import { ChatMessage, ContentBlock, readHistory, textOf } from './chat-history';
import { ClaudeService } from './claude';
import { PrototypeState } from './state';

type ChatEvent =
  | { type: 'line'; line: string }
  | { type: 'exit'; code: number | null; errors: string };

interface Denial {
  tool_name: string;
  tool_use_id: string;
  tool_input: unknown;
}

/** Los mensajes de `--output-format stream-json` que se miran. */
interface StreamMessage {
  type?: string;
  subtype?: string;
  session_id?: string;
  parent_tool_use_id?: string | null;
  message?: { content?: string | ContentBlock[] };
  is_error?: boolean;
  result?: string;
  permission_denials?: Denial[];
}

const MAX_INPUT_SHOWN = 300;

/**
 * El paso de la terminal al chat y vuelta. Una sesión la tiene un solo proceso: antes de abrir
 * uno se espera a que el otro haya salido.
 */
@Injectable({ providedIn: 'root' })
export class ChatService {
  readonly messages = signal<readonly ChatMessage[]>([]);
  /** El proceso del chat está abierto. */
  readonly open = signal(false);
  /** Se está cerrando uno y abriendo otro. */
  readonly switching = signal(false);

  private readonly state = inject(PrototypeState);
  private readonly claude = inject(ClaudeService);
  /** El número del chat abierto: lo que llegue de uno anterior no cuenta. */
  private current = 0;
  /** Las denegaciones ya mostradas. */
  private readonly denied = new Set<string>();
  /** Los cambios van de uno en uno. */
  private queue: Promise<unknown> = Promise.resolve();

  /** Cierra la CLI y continúa su sesión en el chat. */
  toChat(): Promise<void> {
    return this.change(async () => {
      if (this.state.leftView() === 'chat') {
        return;
      }
      await this.claude.close();
      this.state.leftView.set('chat');
      this.messages.set([]);
      await this.showHistory();
      await this.start();
    });
  }

  /** Cierra el chat y continúa su sesión en la CLI. */
  toCli(): Promise<void> {
    return this.change(async () => {
      if (this.state.leftView() !== 'chat') {
        return;
      }
      await this.stop();
      this.state.leftView.set('terminal');
      const id = this.claude.sessionId();
      await this.claude.open(['--resume', id], id, this.claude.cwd);
    });
  }

  /** Vuelve a la terminal sin abrir nada: para lo que la va a usar para otra cosa. */
  leave(): Promise<void> {
    return this.change(async () => {
      if (this.state.leftView() === 'chat') {
        await this.stop();
        this.state.leftView.set('terminal');
      }
    });
  }

  async send(text: string): Promise<void> {
    this.add('user', text);
    this.state.claudeStatus.set('Trabajando');
    try {
      await invoke('chat_send', { text });
    } catch (error) {
      this.state.claudeStatus.set('Terminado');
      this.add('aviso', String(error));
    }
  }

  private change(task: () => Promise<void>): Promise<void> {
    const result = this.queue.then(async () => {
      this.switching.set(true);
      try {
        await task();
      } catch (error) {
        this.claude.log(String(error));
        this.add('aviso', String(error));
      } finally {
        this.switching.set(false);
      }
    });
    this.queue = result;
    return result;
  }

  /** Los mensajes ya dichos en la sesión, también los de la CLI. */
  private async showHistory(): Promise<void> {
    try {
      const jsonl = await invoke<string>('chat_history', { path: this.claude.transcript });
      this.messages.set(readHistory(jsonl));
    } catch (error) {
      this.add('aviso', `No se han podido leer los mensajes anteriores: ${String(error)}`);
    }
  }

  private async start(): Promise<void> {
    const chat = ++this.current;
    const session = this.claude.sessionId();
    const output = new Channel<ChatEvent>();
    output.onmessage = (event) => {
      if (chat !== this.current) {
        return;
      }
      if (event.type === 'line') {
        this.onLine(event.line);
        return;
      }
      this.open.set(false);
      this.state.claudeStatus.set('Cerrado');
      this.claude.log(`Chat terminado solo (código ${event.code})`);
      this.add('aviso', `El chat se ha cerrado (código ${event.code}). ${event.errors.trim()}`);
    };
    const pid = await invoke<number>('chat_start', { session, cwd: this.claude.cwd, output });
    this.open.set(true);
    this.state.claudeStatus.set('Terminado');
    this.claude.log(`Chat abierto (sesión ${session}, proceso ${pid})`);
  }

  private async stop(): Promise<void> {
    // Desde ya no se hace caso de lo que diga.
    this.current++;
    await invoke('chat_stop');
    if (this.open()) {
      this.claude.log('Chat cerrado');
    }
    this.open.set(false);
    this.state.claudeStatus.set('Cerrado');
  }

  private onLine(line: string): void {
    let data: StreamMessage;
    try {
      data = JSON.parse(line) as StreamMessage;
    } catch {
      return;
    }
    if (data.type === 'system' && data.subtype === 'init') {
      // Claude dice en cada turno en qué sesión está.
      if (data.session_id && data.session_id !== this.claude.sessionId()) {
        this.claude.log(`La sesión ahora es ${data.session_id}`);
        this.claude.sessionId.set(data.session_id);
      }
    } else if (data.type === 'assistant' && !data.parent_tool_use_id) {
      const text = textOf(data.message?.content);
      if (text) {
        this.add('assistant', text);
      }
    } else if (data.type === 'result') {
      this.showDenials(data.permission_denials ?? []);
      if (data.is_error) {
        this.add('aviso', `El turno ha fallado: ${data.result ?? data.subtype}`);
      }
      this.state.claudeStatus.set('Terminado');
    }
  }

  private showDenials(denials: Denial[]): void {
    for (const { tool_name, tool_use_id, tool_input } of denials) {
      if (!this.denied.has(tool_use_id)) {
        this.denied.add(tool_use_id);
        const input = JSON.stringify(tool_input).slice(0, MAX_INPUT_SHOWN);
        this.add('aviso', `Permiso denegado: ${tool_name} ${input}`);
      }
    }
  }

  private add(role: ChatMessage['role'], text: string): void {
    this.messages.update((all) => [...all, { role, text }]);
  }
}
