import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';
import { Terminal } from '@xterm/xterm';

import { ProgramStatus } from '../../../data/terminals/session/program-status';
import { TerminalListeners } from '../../../data/terminals/session/terminal-processes';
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
