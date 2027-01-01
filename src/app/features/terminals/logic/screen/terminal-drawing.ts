import { FitAddon } from '@xterm/addon-fit';
import { WebglAddon } from '@xterm/addon-webgl';
import { Terminal } from '@xterm/xterm';

const FIT_AFTER_MS = 60;

export class TerminalDrawing {
  private readonly fitting = new FitAddon();
  private readonly observer = new ResizeObserver(() => {
    clearTimeout(this.fitTimer);
    this.fitTimer = setTimeout(() => this.fit(), FIT_AFTER_MS);
  });
  private fitTimer: ReturnType<typeof setTimeout> | undefined;
  private webgl: WebglAddon | null = null;
  private attached = false;

  constructor(
    private readonly xterm: Terminal,
    private readonly element: HTMLElement,
  ) {
    xterm.loadAddon(this.fitting);
  }

  attach(): void {
    this.attached = true;
    this.observer.observe(this.element);
  }

  fit(): void {
    if (this.attached && this.element.clientWidth > 0 && this.element.clientHeight > 0) {
      this.fitting.fit();
    }
  }

  start(): void {
    if (this.webgl) {
      return;
    }
    const webgl = new WebglAddon();
    try {
      this.xterm.loadAddon(webgl);
    } catch {
      webgl.dispose();
      return;
    }
    webgl.onContextLoss(() => {
      webgl.dispose();
      this.webgl = null;
      this.fit();
    });
    this.webgl = webgl;
    this.fit();
  }

  stop(): void {
    this.webgl?.dispose();
    this.webgl = null;
  }

  disconnect(): void {
    this.observer.disconnect();
  }
}
