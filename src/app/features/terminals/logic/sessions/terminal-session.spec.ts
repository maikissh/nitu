import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';
import { Terminal } from '@xterm/xterm';

import { ProgramStatus } from '../../../../data/terminals/session/program-status';
import { TerminalListeners } from '../../../../data/terminals/session/terminal-processes';
import { AgentWatcher, TerminalSession } from './terminal-session';

const BRACKETED_PASTE_ON = '\x1b[?2004h';
const IDLE_REPORT = '\x1b]7501;state=idle\x07';

describe('TerminalSession', () => {
  let written: string;
  let pasted: string[];
  let calls: [string, unknown][];
  let listeners: TerminalListeners;
  let statuses: ProgramStatus[];
  let session: TerminalSession;
  let watcher: AgentWatcher;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      },
    );
    written = '';
    pasted = [];
    vi.spyOn(Terminal.prototype, 'paste').mockImplementation((text) => void pasted.push(text));
    calls = [];
    statuses = [];
    mockIPC((command, args) => {
      calls.push([command, args]);
      if (command === 'write_terminal') {
        written += new TextDecoder().decode(args as Uint8Array);
      }
      return command === 'folder_exists' ? true : null;
    });
    watcher = {
      reportsStatus: true,
      status: (status) => statuses.push(status),
      title: () => undefined,
      interrupted: () => undefined,
      progress: () => undefined,
    };
    session = new TerminalSession('/p', 't');
  });

  afterEach(async () => {
    await session.dispose();
    clearMocks();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  async function start(agent: AgentWatcher | null = watcher): Promise<void> {
    await session.start(
      '/p',
      '/p',
      (_cwd, _size, given) => {
        listeners = given;
        return Promise.resolve(7);
      },
      () => undefined,
      agent,
    );
  }

  async function print(text: string): Promise<void> {
    listeners.output(new TextEncoder().encode(text));
    await vi.advanceTimersByTimeAsync(50);
  }

  it('does not take Alt as Meta, so that it writes symbols on macOS', () => {
    const { xterm } = session as unknown as { xterm: Terminal };

    expect(xterm.options.macOptionIsMeta).toBe(false);
  });

  describe('the console of Windows', () => {
    const consoleOf = (terminal: TerminalSession) =>
      (terminal as unknown as { xterm: Terminal }).xterm.options.windowsPty;

    async function openOn(userAgent: string): Promise<TerminalSession> {
      vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent);
      mockIPC((command) => (command === 'windows_build' ? 26300 : null));
      const opened = new TerminalSession('/p', 'w');
      await vi.advanceTimersByTimeAsync(50);
      return opened;
    }

    it('is told to the terminal with the number of the system', async () => {
      const opened = await openOn('Mozilla/5.0 (Windows NT 10.0)');

      expect(consoleOf(opened)).toEqual({ backend: 'conpty', buildNumber: 26300 });
      await opened.dispose();
    });

    it('is not looked for on Linux', async () => {
      const opened = await openOn('Mozilla/5.0 (X11; Linux x86_64)');

      expect(consoleOf(opened)).toEqual({});
      await opened.dispose();
    });
  });

  describe('the Escape key', () => {
    it.each([
      ['Mozilla/5.0 (Windows NT 10.0)', '\x1b[27;1;27;1;0;1_\x1b[27;1;27;0;0;1_'],
      ['Mozilla/5.0 (X11; Linux x86_64)', '\x1b'],
      ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', '\x1b'],
    ])('reaches the program at once in %s', async (userAgent, expected) => {
      vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent);
      await start();

      (session as unknown as { xterm: Terminal }).xterm.input('\x1b');
      await vi.advanceTimersByTimeAsync(50);

      expect(written).toBe(expected);
    });
  });

  describe('composed letters', () => {
    it.each([
      ['Mozilla/5.0 (X11; Linux x86_64)', 0],
      ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 1],
    ])('are left to the terminal or not in %s', async (userAgent, reached) => {
      vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent);
      vi.stubGlobal('matchMedia', () => ({
        addListener: () => undefined,
        removeListener: () => undefined,
      }));
      const host = document.body.appendChild(document.createElement('div'));
      await session.show(host);
      const field = host.querySelector('textarea')!;
      const seen = vi.fn();
      field.addEventListener('compositionstart', seen);

      field.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));

      expect(seen).toHaveBeenCalledTimes(reached);
      host.remove();
    });
  });

  describe('a quick command of several lines', () => {
    const ADD_LINE = '\x1b[13;28;13;1;16;1_\x1b[13;28;13;0;16;1_';

    async function typeOn(userAgent: string, shellOutput: string): Promise<void> {
      vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent);
      await start(null);
      const typed = session.type('uno\r\ndos', false);
      await print(shellOutput);
      await vi.advanceTimersByTimeAsync(6000);
      await typed;
    }

    it('does not run its first line in a shell of Windows', async () => {
      await typeOn('Mozilla/5.0 (Windows NT 10.0)', 'PS C:\\> ');

      expect(written).toBe(`uno${ADD_LINE}dos`);
      expect(pasted).toEqual([]);
    });

    it.each([
      ['Mozilla/5.0 (Windows NT 10.0)', BRACKETED_PASTE_ON],
      ['Mozilla/5.0 (X11; Linux x86_64)', '$ '],
      ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', '% '],
    ])('is pasted in %s when the shell marks it or does not need it', async (userAgent, output) => {
      await typeOn(userAgent, output);

      expect(pasted).toEqual(['uno\r\ndos']);
    });
  });

  describe('CMD', () => {
    const ADD_LINE = '\x1b[13;28;13;1;16;1_\x1b[13;28;13;0;16;1_';

    beforeEach(() => {
      session = new TerminalSession('/p', 'c', true, undefined, undefined, 'cmd');
    });

    async function shiftEnterOn(userAgent: string, output: string, agent: AgentWatcher | null) {
      vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent);
      let handler!: (event: KeyboardEvent) => boolean;
      vi.spyOn(Terminal.prototype, 'attachCustomKeyEventHandler').mockImplementation(
        (given) => void (handler = given),
      );
      vi.spyOn(Terminal.prototype, 'open').mockImplementation(() => undefined);
      const host = document.createElement('div');
      document.body.append(host);
      void session.show(host);
      await vi.advanceTimersByTimeAsync(100);
      await start(agent);
      await print(output);
      written = '';
      handler(new KeyboardEvent('keydown', { key: 'Enter', shiftKey: true }));
      await vi.advanceTimersByTimeAsync(50);
      host.remove();
    }

    const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0)';

    it('takes Shift+Enter as Enter at its prompt', async () => {
      await shiftEnterOn(WINDOWS, 'C:\\p>', null);

      expect(written).toBe('\r');
      expect(written).not.toContain(ADD_LINE);
    });

    it('lets a program of its own take Shift+Enter as a new line', async () => {
      await shiftEnterOn(WINDOWS, BRACKETED_PASTE_ON, null);

      expect(written).toBe('\x1b\r');
    });

    it('types several lines without the keys of PSReadLine', async () => {
      vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(WINDOWS);
      await start(null);
      const typed = session.type('uno\r\ndos', false);
      await print('C:\\p>');
      await vi.advanceTimersByTimeAsync(6000);
      await typed;

      expect(pasted).toEqual(['uno\r\ndos']);
      expect(written).toBe('');
    });
  });

  describe('paste', () => {
    it('waits for a report of the agent and for a moment of silence', async () => {
      await start();
      await print(BRACKETED_PASTE_ON);

      expect(session.paste('hola')).toBe(false);

      await print(IDLE_REPORT);

      expect(session.paste('hola')).toBe(false);

      await vi.advanceTimersByTimeAsync(1000);

      expect(session.paste('uno\ndos')).toBe(true);
      expect(pasted).toEqual(['uno\ndos']);
    });

    it('pastes after a while even if the agent keeps writing', async () => {
      await start();
      await print(BRACKETED_PASTE_ON + IDLE_REPORT);
      for (let step = 0; step < 10; step++) {
        await vi.advanceTimersByTimeAsync(500);
        await print('.');
      }

      expect(session.paste('hola')).toBe(true);
    });

    it('never pastes without bracketed paste, in a shell or after the agent leaves', async () => {
      await start();
      await print(IDLE_REPORT);
      await vi.advanceTimersByTimeAsync(6000);

      expect(session.paste('rm -rf x\n')).toBe(false);

      await print(BRACKETED_PASTE_ON);
      session.leaveAgent(null);
      await vi.advanceTimersByTimeAsync(50);

      expect(session.paste('rm -rf x\n')).toBe(false);
      expect(pasted).toEqual([]);
    });
  });

  describe('paste on Windows', () => {
    beforeEach(() =>
      vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (Windows NT 10.0)'),
    );

    it('does not wait for ever for a report that has been lost', async () => {
      await start();
      await print(BRACKETED_PASTE_ON);

      expect(session.paste('hola')).toBe(false);

      await vi.advanceTimersByTimeAsync(1000);

      expect(session.paste('hola')).toBe(true);
    });

    it('still needs the agent to accept pasted text and to be quiet', async () => {
      await start();
      await vi.advanceTimersByTimeAsync(2000);

      expect(session.paste('hola')).toBe(false);

      await print(BRACKETED_PASTE_ON);

      expect(session.paste('hola')).toBe(false);
    });
  });

  describe('paste without status', () => {
    beforeEach(() => (watcher = { ...watcher, reportsStatus: false }));

    it('pastes once the agent accepts pasted text and goes quiet', async () => {
      await start();
      await vi.advanceTimersByTimeAsync(2000);

      expect(session.paste('hola')).toBe(false);

      await print(BRACKETED_PASTE_ON);

      expect(session.paste('hola')).toBe(false);

      await vi.advanceTimersByTimeAsync(1000);

      expect(session.paste('hola')).toBe(true);
    });

    it('never pastes without bracketed paste or while the agent keeps writing', async () => {
      await start();
      await print('listo');
      await vi.advanceTimersByTimeAsync(6000);

      expect(session.paste('hola')).toBe(false);

      await print(BRACKETED_PASTE_ON);
      for (let step = 0; step < 12; step++) {
        await vi.advanceTimersByTimeAsync(500);
        await print('.');
      }

      expect(session.paste('hola')).toBe(false);
      expect(pasted).toEqual([]);
    });
  });

  describe('setFont', () => {
    it('changes the font of an open terminal without closing its process', async () => {
      await start();

      await session.setFont({ font: 'Hack', fontSize: 20 });

      const xterm = (session as unknown as { xterm: Terminal }).xterm;
      expect(xterm.options.fontFamily).toMatch(/^"Hack", /);
      expect(xterm.options.fontSize).toBe(20);
      expect(session.running).toBe(true);
      expect(calls.map(([command]) => command)).not.toContain('close_terminal');
    });
  });

  describe('start', () => {
    it('answers that it understands program reports, only to an agent', async () => {
      await start();
      await print('\x1b]7501;?\x07');

      expect(written).toBe('\x1b]7501;?\x1b\\');
      expect(statuses).toEqual([]);
    });

    it('answers as keys on Windows, where its console drops the sequence itself', async () => {
      vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (Windows NT 10.0)');
      await start();
      await print('\x1b]7501;?\x07');

      expect(written.startsWith('\x1b[0;0;27;1;0;1_\x1b[0;0;93;1;0;1_')).toBe(true);
    });

    it('keeps what it answers before the process is ready and sends it in order', async () => {
      let ready!: (id: number) => void;
      const started = session.start(
        '/p',
        '/p',
        (_cwd, _size, given) => {
          listeners = given;
          return new Promise<number>((resolve) => (ready = resolve));
        },
        () => undefined,
        watcher,
      );
      await vi.advanceTimersByTimeAsync(0);
      await print('\x1b[6n\x1b]7501;?\x07');
      expect(written).toBe('');

      ready(7);
      await started;

      expect(written).toBe('\x1b[1;1R\x1b]7501;?\x1b\\');
    });

    it('confirms the output it has drawn, so the program is not left waiting', async () => {
      await start(null);
      await print('a'.repeat(40_000));
      await print('b'.repeat(40_000));

      expect(calls.filter(([command]) => command === 'acknowledge_terminal')).toEqual([
        ['acknowledge_terminal', { id: 7, bytes: 80_000 }],
      ]);
    });

    it('closes the process that opens after the terminal was closed', async () => {
      await session.start(
        '/p',
        '/p',
        async () => {
          void session.dispose();
          return 9;
        },
        () => undefined,
      );

      expect(calls).toContainEqual(['close_terminal', { id: 9 }]);
      expect(session.running).toBe(false);
    });

    it('uses the other folder when the saved one is gone, and says why it failed', async () => {
      clearMocks();
      mockIPC(() => false);
      let opened = '';

      const failure = await session.start(
        '/p/gone',
        '/p',
        (cwd) => {
          opened = cwd;
          return Promise.reject('sin permiso');
        },
        () => undefined,
      );

      expect(opened).toBe('/p');
      expect(failure).toEqual({ error: 'sin permiso' });
      expect(session.failure()).toContain('sin permiso');
    });
  });
});
