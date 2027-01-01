import { Terminal } from '@xterm/xterm';

import type { System } from '../../../../data/models';

const DELETE_WORD = '\x17';
const DELETE_LINE = '\x15';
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
  system: System = 'linux',
): void {
  let plainPasteKey = false;

  xterm.attachCustomKeyEventHandler((event) => {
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
    const key = event.key.toLowerCase();
    if (system === 'macos') {
      return handleMacKey(event, key);
    }
    if (!event.ctrlKey || event.altKey || event.metaKey) {
      return true;
    }
    if (key === 'backspace' && !event.shiftKey) {
      return sendInstead(event, DELETE_WORD);
    }
    if (key === 'v') {
      if (event.type === 'keydown') {
        plainPasteKey = !event.shiftKey;
      }
      return false;
    }
    if (key === 'c' && (event.shiftKey || xterm.hasSelection())) {
      return copyInstead(event);
    }
    return true;
  });

  function handleMacKey(event: KeyboardEvent, key: string): boolean {
    if (event.ctrlKey || event.shiftKey) {
      return true;
    }
    if (key === 'backspace' && event.altKey !== event.metaKey) {
      return sendInstead(event, event.metaKey ? DELETE_LINE : DELETE_WORD);
    }
    if (!event.metaKey || event.altKey) {
      return true;
    }
    if (key === 'c') {
      return copyInstead(event);
    }
    return key !== 'v';
  }

  function sendInstead(event: KeyboardEvent, data: string): false {
    event.preventDefault();
    if (event.type === 'keydown') {
      send(data);
    }
    return false;
  }

  function copyInstead(event: KeyboardEvent): false {
    event.preventDefault();
    if (event.type === 'keydown' && xterm.hasSelection()) {
      void navigator.clipboard.writeText(xterm.getSelection()).then(() => xterm.clearSelection());
    }
    return false;
  }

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
      if (fromPlainKey || system === 'macos') {
        send(pasteKey());
      }
    },
    true,
  );
}
