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

  describe('on macOS', () => {
    let mac: HTMLElement;

    beforeEach(() => {
      mac = element = document.createElement('div');
      const xterm = {
        attachCustomKeyEventHandler: (handler: typeof handle) => (handle = handler),
        hasSelection: () => selection !== '',
        getSelection: () => selection,
        clearSelection: () => (selection = ''),
      };
      bindClipboard(
        xterm as unknown as Terminal,
        mac,
        (data) => sent.push(data),
        () => false,
        undefined,
        undefined,
        'macos',
      );
    });

    const key = (name: string, extra: KeyboardEventInit) => {
      const event = new KeyboardEvent('keydown', {
        key: name,
        cancelable: true,
        ...extra,
      });
      return { passed: handle(event), prevented: event.defaultPrevented };
    };

    it('copies the selection with Cmd+C', async () => {
      selection = 'texto';

      expect(key('c', { metaKey: true })).toEqual({
        passed: false,
        prevented: true,
      });
      await Promise.resolve();
      expect(copied).toEqual(['texto']);
    });

    it('leaves Cmd+V to the paste event of the system, so the text is pasted once', () => {
      expect(key('v', { metaKey: true })).toEqual({
        passed: false,
        prevented: false,
      });
      expect(paste('hola').defaultPrevented).toBe(false);
      expect(sent).toEqual([]);
    });

    it('sends the image key once when there is only an image, also from the Edit menu', () => {
      key('v', { metaKey: true });

      expect(paste('').defaultPrevented).toBe(true);
      expect(sent).toEqual(['\x16']);

      paste('');

      expect(sent).toEqual(['\x16', '\x16']);
    });

    it('always gives Ctrl+C and Ctrl+V to the program, also with a selection', () => {
      selection = 'texto';

      expect(key('c', { ctrlKey: true })).toEqual({
        passed: true,
        prevented: false,
      });
      expect(key('v', { ctrlKey: true })).toEqual({
        passed: true,
        prevented: false,
      });
      expect(copied).toEqual([]);
    });

    it('lets Alt write symbols', () => {
      expect(key('@', { altKey: true })).toEqual({
        passed: true,
        prevented: false,
      });
      expect(sent).toEqual([]);
    });

    it('deletes a word with Alt+Backspace', () => {
      expect(key('Backspace', { altKey: true })).toEqual({
        passed: false,
        prevented: true,
      });
      expect(sent).toEqual(['\x17']);
    });

    it('deletes the line with Cmd+Backspace', () => {
      expect(key('Backspace', { metaKey: true })).toEqual({
        passed: false,
        prevented: true,
      });
      expect(sent).toEqual(['\x15']);
    });
  });
});
