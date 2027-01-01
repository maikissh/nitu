import { Terminal } from '@xterm/xterm';

const DELETE_WORD = '\x17';
export const PASTE_KEY = '\x16';
export const NEW_LINE = '\x1b\r';
export const ENTER_KEY = '\r';
export const ADD_LINE = '\x1b[13;28;13;1;16;1_\x1b[13;28;13;0;16;1_';
export const ESCAPE_KEY = '\x1b[27;1;27;1;0;1_\x1b[27;1;27;0;0;1_';

export function bindClipboard(
  xterm: Terminal,
  element: HTMLElement,
  send: (data: string) => void,
  isKeptByApp: (event: KeyboardEvent) => boolean,
  newLine: () => string = () => NEW_LINE,
  pasteKey: () => string = () => PASTE_KEY,
): void {
  let plainPasteKey = false;

  xterm.attachCustomKeyEventHandler((event) => {
    // Sin tocarlo, para que llegue al sistema: xterm se lo mandaría al programa y no cerraría la ventana.
    if (isKeptByApp(event) || (event.altKey && event.key === 'F4')) {
      return false;
    }
    if (event.key === 'Enter' && event.shiftKey && !event.ctrlKey && !event.altKey) {
      event.preventDefault();
      if (event.type === 'keydown') {
        send(newLine());
      }
      return false;
    }
    if (!event.ctrlKey || event.altKey || event.metaKey) {
      return true;
    }
    const key = event.key.toLowerCase();
    if (key === 'backspace' && !event.shiftKey) {
      event.preventDefault();
      if (event.type === 'keydown') {
        send(DELETE_WORD);
      }
      return false;
    }
    if (key === 'v') {
      if (event.type === 'keydown') {
        plainPasteKey = !event.shiftKey;
      }
      return false;
    }
    if (key === 'c' && (event.shiftKey || xterm.hasSelection())) {
      event.preventDefault();
      if (event.type === 'keydown' && xterm.hasSelection()) {
        void navigator.clipboard.writeText(xterm.getSelection()).then(() => xterm.clearSelection());
      }
      return false;
    }
    return true;
  });

  element.addEventListener(
    'paste',
    (event) => {
      const fromPlainKey = plainPasteKey;
      plainPasteKey = false;
      if (event.clipboardData?.getData('text/plain')) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      if (fromPlainKey) {
        send(pasteKey());
      }
    },
    true,
  );
}
