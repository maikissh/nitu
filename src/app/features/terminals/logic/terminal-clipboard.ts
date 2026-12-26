import { Terminal } from '@xterm/xterm';

const DELETE_WORD = '\x17';
const NEW_LINE = '\x1b\r';

export function bindClipboard(
  xterm: Terminal,
  element: HTMLElement,
  send: (data: string) => void,
  isKeptByApp: (event: KeyboardEvent) => boolean,
): void {
  let plainPasteKey = false;

  xterm.attachCustomKeyEventHandler((event) => {
    if (isKeptByApp(event)) {
      return false;
    }
    if (event.key === 'Enter' && event.shiftKey && !event.ctrlKey && !event.altKey) {
      event.preventDefault();
      if (event.type === 'keydown') {
        send(NEW_LINE);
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
        send('\x16');
      }
    },
    true,
  );
}
