import { Terminal } from '@xterm/xterm';

import { bindClipboard } from './terminal-clipboard';

describe('bindClipboard', () => {
  let handle: (event: KeyboardEvent) => boolean;
  let selection: string;
  let copied: string[];
  let sent: string[];
  let element: HTMLElement;

  beforeEach(() => {
    selection = '';
    copied = [];
    sent = [];
    element = document.createElement('div');
    vi.stubGlobal('navigator', {
      clipboard: { writeText: (text: string) => Promise.resolve(void copied.push(text)) },
    });
    const xterm = {
      attachCustomKeyEventHandler: (handler: typeof handle) => (handle = handler),
      hasSelection: () => selection !== '',
      getSelection: () => selection,
      clearSelection: () => (selection = ''),
    };
    bindClipboard(
      xterm as unknown as Terminal,
      element,
      (data) => sent.push(data),
      (event) => event.key === 't',
    );
  });

  afterEach(() => vi.unstubAllGlobals());

  const press = (key: string, extra: KeyboardEventInit = {}) =>
    handle(new KeyboardEvent('keydown', { key, ctrlKey: true, ...extra }));

  function paste(text: string): Event {
    const event = new Event('paste', { cancelable: true });
    Object.defineProperty(event, 'clipboardData', { value: { getData: () => text } });
    element.dispatchEvent(event);
    return event;
  }

  it('interrupts with Ctrl+C without a selection and copies with one', async () => {
    expect(press('c')).toBe(true);

    selection = 'texto';

    expect(press('c')).toBe(false);
    await Promise.resolve();
    expect(copied).toEqual(['texto']);
  });

  it('leaves the shortcuts of the app to the app', () => {
    expect(press('t')).toBe(false);
  });

  it('leaves Alt+F4 to the system', () => {
    const alt = { ctrlKey: false, altKey: true };

    expect(press('F4', alt)).toBe(false);
    expect(press('F5', alt)).toBe(true);
    expect(sent).toEqual([]);
  });

  it('lets the text be pasted and passes Ctrl+V on when there is only an image', () => {
    expect(press('v')).toBe(false);
    expect(paste('hola').defaultPrevented).toBe(false);

    press('v');

    expect(paste('').defaultPrevented).toBe(true);
    expect(sent).toEqual(['\x16']);

    press('V', { shiftKey: true });
    paste('');

    expect(sent).toEqual(['\x16']);
  });

  it('sends the key the agent takes an image with', () => {
    const xterm = { attachCustomKeyEventHandler: (handler: typeof handle) => (handle = handler) };
    const other = document.createElement('div');
    bindClipboard(
      xterm as unknown as Terminal,
      other,
      (data) => sent.push(data),
      () => false,
      undefined,
      () => '\x1bv',
    );
    const event = new Event('paste', { cancelable: true });
    Object.defineProperty(event, 'clipboardData', { value: { getData: () => '' } });

    press('v');
    other.dispatchEvent(event);

    expect(sent).toEqual(['\x1bv']);
  });

  it('deletes a whole word with Ctrl+Backspace', () => {
    expect(press('Backspace')).toBe(false);
    expect(sent).toEqual(['\x17']);
  });

  it('asks at each press what a new line is', () => {
    let line = 'uno';
    const xterm = { attachCustomKeyEventHandler: (handler: typeof handle) => (handle = handler) };
    bindClipboard(
      xterm as unknown as Terminal,
      element,
      (data) => sent.push(data),
      () => false,
      () => line,
    );

    press('Enter', { ctrlKey: false, shiftKey: true });
    line = 'dos';
    press('Enter', { ctrlKey: false, shiftKey: true });

    expect(sent).toEqual(['uno', 'dos']);
  });

  it('writes a new line with Shift+Enter without sending the message', () => {
    expect(press('Enter', { ctrlKey: false, shiftKey: true })).toBe(false);
    expect(sent).toEqual(['\x1b\r']);
    expect(press('Enter', { ctrlKey: false })).toBe(true);
  });
});
