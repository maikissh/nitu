import { emit } from '@tauri-apps/api/event';
import { clearMocks, mockIPC, mockWindows } from '@tauri-apps/api/mocks';

import { QUIT_EVENT, runBeforeClosing } from './app-closing';

describe('runBeforeClosing', () => {
  let tray: boolean;
  let calls: string[];

  beforeEach(async () => {
    calls = [];
    mockWindows('main');
    mockIPC(
      (command) => {
        if (command === 'has_tray') {
          return tray;
        }
        if (command.startsWith('plugin:window|')) {
          calls.push(command.slice('plugin:window|'.length));
          if (command === 'plugin:window|close') {
            void emit('tauri://close-requested');
          }
        }
        return null;
      },
      { shouldMockEvents: true },
    );
    await runBeforeClosing(() => Promise.resolve(calls.push('task')));
  });

  afterEach(() => clearMocks());

  it('hides the window when there is a tray and closes it when asked to quit', async () => {
    tray = true;
    await emit('tauri://close-requested');
    await vi.waitFor(() => expect(calls).toEqual(['task', 'hide']));

    calls = [];
    await emit(QUIT_EVENT);

    await vi.waitFor(() => expect(calls).toEqual(['close', 'task', 'destroy']));
  });

  it('closes the window when there is no tray', async () => {
    tray = false;
    await emit('tauri://close-requested');

    await vi.waitFor(() => expect(calls).toEqual(['task', 'destroy']));
  });
});
