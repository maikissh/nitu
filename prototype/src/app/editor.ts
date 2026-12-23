import { Injectable, signal } from '@angular/core';
import { javascript } from '@codemirror/lang-javascript';
import { EditorView, basicSetup } from 'codemirror';

/**
 * WebKitGTK dispara la memoria (varios GB) si escribe con el cursor fuera de la vista, por ejemplo
 * tras bajar con la rueda. Se trae el cursor a la vista antes de que el texto llegue a la página.
 */
function revealCursor(view: EditorView): void {
  const { head } = view.state.selection.main;
  const line = view.lineBlockAt(head);
  const { scrollTop, clientHeight } = view.scrollDOM;
  if (line.bottom < scrollTop || line.top > scrollTop + clientHeight) {
    view.dispatch({ effects: EditorView.scrollIntoView(head, { y: 'center' }) });
    // Medir aquí obliga a CodeMirror a desplazarse y dibujar ya, no en el siguiente fotograma.
    view.coordsAtPos(head);
  }
}

const revealBeforeTyping = EditorView.domEventHandlers({
  keydown(event, view) {
    const writes = event.key.length === 1 || event.key === 'Dead' || event.key === 'Process';
    if (writes && !event.ctrlKey && !event.metaKey) {
      revealCursor(view);
    }
    return false;
  },
  // Texto sin tecla: métodos de entrada y selector de emojis.
  beforeinput(_event, view) {
    revealCursor(view);
    return false;
  },
  compositionstart(_event, view) {
    revealCursor(view);
    return false;
  },
});

const extensions = [basicSetup, javascript({ typescript: true }), revealBeforeTyping];

/** El único editor de la pantalla. */
@Injectable({ providedIn: 'root' })
export class EditorService {
  /** Ya se ha abierto el archivo grande. */
  readonly hasFile = signal(false);
  private view: EditorView | null = null;
  private host: HTMLElement | null = null;

  attach(host: HTMLElement): void {
    this.host = host;
    this.view = new EditorView({ parent: host, extensions });
  }

  destroy(): void {
    this.view?.destroy();
    this.view = null;
  }

  focus(): void {
    this.view?.focus();
  }

  /** Sustituye lo que haya, sin historial de deshacer. Nada toca el disco. */
  open(text: string): void {
    this.require().destroy();
    this.view = new EditorView({ parent: this.host!, doc: text, extensions });
    this.hasFile.set(true);
  }

  /** El elemento que se desplaza. */
  get scroller(): HTMLElement {
    return this.require().scrollDOM;
  }

  private require(): EditorView {
    if (!this.view) {
      throw new Error('El editor todavía no está creado');
    }
    return this.view;
  }
}
