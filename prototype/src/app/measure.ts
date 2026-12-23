import { Injectable, inject } from '@angular/core';

import { bigTypeScriptFile } from './big-file';
import { ChatService } from './chat';
import { EditorService } from './editor';
import { PrototypeState } from './state';
import { TerminalLaunch, TerminalService } from './terminal';

/** Lo que dura el recorrido del archivo. */
const SCROLL_MS = 10_000;
/** Última línea de la salida de prueba: cuando está pintada, se ha acabado. */
const END_MARK = '=== FIN ===';
const FILLER = 'línea de salida de prueba con tildes, ñ y algo de texto ····';

/**
 * 100.000 líneas de unos 70 caracteres (unos 7 MB). Se abre un programa concreto, así que no
 * depende de la shell del usuario.
 */
function floodLaunch(): TerminalLaunch {
  if (navigator.userAgent.includes('Windows')) {
    const script =
      `[Console]::OutputEncoding = [Text.Encoding]::UTF8; $t = '${FILLER}'; ` +
      `for ($i = 1; $i -le 100000; $i++) { [Console]::WriteLine('{0,6}  {1}' -f $i, $t) }; ` +
      `[Console]::WriteLine('${END_MARK}')`;
    return { program: 'powershell.exe', args: ['-NoProfile', '-NoLogo', '-Command', script], cwd: '' };
  }
  const script =
    `awk -v t='${FILLER}' 'BEGIN { for (i = 1; i <= 100000; i++) printf "%6d  %s\\n", i, t }'; ` +
    `echo '${END_MARK}'`;
  return { program: '/bin/sh', args: ['-c', script], cwd: '' };
}

/** Termina cuando lo cambiado hasta ahora ya está en pantalla. */
function painted(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
}

/** Cuenta los fotogramas entre su creación y `stop`. */
class FrameMeter {
  private readonly start = performance.now();
  private last = this.start;
  private frames = 0;
  private worst = 0;
  private slow = 0;
  private request = requestAnimationFrame(() => this.tick());

  stop(): string {
    cancelAnimationFrame(this.request);
    const now = performance.now();
    // El hueco abierto también cuenta: si no, un tirón final no se vería.
    const worst = Math.max(this.worst, now - this.last);
    const fps = (this.frames * 1000) / (now - this.start);
    return (
      `${fps.toFixed(0)} FPS de media, peor fotograma ${worst.toFixed(0)} ms ` +
      `(${(1000 / worst).toFixed(0)} FPS), ${this.slow} de más de 50 ms`
    );
  }

  private tick(): void {
    const now = performance.now();
    const delta = now - this.last;
    this.last = now;
    this.frames++;
    this.worst = Math.max(this.worst, delta);
    this.slow += delta > 50 ? 1 : 0;
    this.request = requestAnimationFrame(() => this.tick());
  }
}

/** Las tres medidas de la fase 0. */
@Injectable({ providedIn: 'root' })
export class MeasureService {
  private readonly state = inject(PrototypeState);
  private readonly chat = inject(ChatService);
  private readonly editor = inject(EditorService);
  private readonly terminal = inject(TerminalService);

  openBigFile(): Promise<void> {
    return this.run('Abrir', async () => {
      const text = bigTypeScriptFile();
      await painted();
      const start = performance.now();
      this.editor.open(text);
      await painted();
      const time = performance.now() - start;
      const size = new TextEncoder().encode(text).length / 1_000_000;
      this.editor.focus();
      return `${time.toFixed(0)} ms (50.000 líneas, ${size.toFixed(2)} MB)`;
    });
  }

  scrollFile(): Promise<void> {
    return this.run('Recorrer', async () => {
      const scroller = this.editor.scroller;
      scroller.scrollTop = 0;
      await painted();
      const meter = new FrameMeter();
      const start = performance.now();
      await new Promise<void>((resolve) => {
        const step = () => {
          const progress = Math.min(1, (performance.now() - start) / SCROLL_MS);
          scroller.scrollTop = progress * (scroller.scrollHeight - scroller.clientHeight);
          if (progress < 1) {
            requestAnimationFrame(step);
          } else {
            resolve();
          }
        };
        requestAnimationFrame(step);
      });
      return `${SCROLL_MS / 1000} s de arriba abajo, ${meter.stop()}`;
    });
  }

  flood(): Promise<void> {
    return this.run('100.000 líneas', async () => {
      const { xterm } = this.terminal;
      await this.chat.leave();
      let meter: FrameMeter | null = null;
      let firstOutput = 0;
      let done!: (complete: boolean) => void;
      const finished = new Promise<boolean>((resolve) => (done = resolve));
      const start = performance.now();
      const first = xterm.onWriteParsed(() => {
        first.dispose();
        firstOutput = performance.now();
        meter = new FrameMeter();
      });
      let mark: { dispose(): void } | null = null;
      try {
        const session = await this.terminal.start(floodLaunch());
        mark = xterm.onWriteParsed(() => this.endMarkShown() && done(true));
        // Para poder escribir en el editor mientras sale.
        this.editor.focus();
        // Si el proceso acaba antes (cerrado o con error), se mira lo que llegó a pintarse.
        void session.exited.then(() => xterm.write('', () => done(this.endMarkShown())));
        if (!(await finished)) {
          return 'interrumpida antes de terminar';
        }
        await painted();
        const end = performance.now();
        return (
          `${((end - start) / 1000).toFixed(2)} s ` +
          `(${((end - (firstOutput || start)) / 1000).toFixed(2)} s desde la primera salida), ` +
          `${(meter as FrameMeter | null)?.stop() ?? 'sin FPS'}`
        );
      } finally {
        first.dispose();
        mark?.dispose();
      }
    });
  }

  private endMarkShown(): boolean {
    const buffer = this.terminal.xterm.buffer.active;
    const last = buffer.baseY + buffer.cursorY;
    for (let row = last; row >= Math.max(0, last - 3); row--) {
      if (buffer.getLine(row)?.translateToString(true) === END_MARK) {
        return true;
      }
    }
    return false;
  }

  private async run(name: string, measure: () => Promise<string>): Promise<void> {
    if (this.state.measuring()) {
      return;
    }
    this.state.measuring.set(true);
    const webgl = this.state.webglStatus();
    let result: string;
    try {
      result = await measure();
    } catch (error) {
      result = `fallo: ${String(error)}`;
    }
    const now = this.state.webglStatus();
    const label = now === webgl ? webgl : `${webgl} → ${now}`;
    this.state.metrics.update((all) => [`${name} [WebGL ${label}]: ${result}`, ...all]);
    this.state.measuring.set(false);
  }
}
