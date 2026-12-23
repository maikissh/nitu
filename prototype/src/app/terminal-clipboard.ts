import { Terminal } from '@xterm/xterm';

/**
 * Teclas de copiar y pegar, iguales en Linux y Windows:
 * - Ctrl+C con selección y Ctrl+Shift+C copian; Ctrl+C sin selección interrumpe.
 * - Ctrl+V y Ctrl+Shift+V pegan.
 *
 * Para pegar no se lee el portapapeles: se deja que la vista web haga su pegado y llegue a xterm
 * como evento `paste`, que no pide permiso y respeta el pegado protegido.
 */
export function bindClipboard(
  xterm: Terminal,
  host: HTMLElement,
  send: (data: string) => void,
): void {
  // La última tecla de pegar fue Ctrl+V sin Shift.
  let plainPasteKey = false;

  xterm.attachCustomKeyEventHandler((event) => {
    if (!event.ctrlKey || event.altKey || event.metaKey) {
      return true;
    }
    const key = event.key.toLowerCase();
    if (key === 'v') {
      // Sin `preventDefault`: así la vista web pega.
      if (event.type === 'keydown') {
        plainPasteKey = !event.shiftKey;
      }
      return false;
    }
    if (key === 'c' && (event.shiftKey || xterm.hasSelection())) {
      // También evita que WebView2 abra su inspector con Ctrl+Shift+C.
      event.preventDefault();
      if (event.type === 'keydown' && xterm.hasSelection()) {
        copy(xterm);
      }
      return false;
    }
    return true;
  });

  // En fase de captura, antes que xterm.
  host.addEventListener(
    'paste',
    (event) => {
      const fromPlainKey = plainPasteKey;
      plainPasteKey = false;
      if (event.clipboardData?.getData('text/plain')) {
        return;
      }
      // Sin texto (por ejemplo, una imagen): la tecla llega al programa, que puede leerla él.
      event.preventDefault();
      event.stopPropagation();
      if (fromPlainKey) {
        send('\x16');
      }
    },
    true,
  );
}

function copy(xterm: Terminal): void {
  navigator.clipboard.writeText(xterm.getSelection()).then(
    // Sin selección, el siguiente Ctrl+C interrumpe.
    () => xterm.clearSelection(),
    (error) => console.error('No se pudo copiar', error),
  );
}
