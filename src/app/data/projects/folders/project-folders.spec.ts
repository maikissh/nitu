import { clearMocks, mockIPC, mockWindows } from '@tauri-apps/api/mocks';

import { createRepository, folderExists, isGitRepository, listFolder, pickFolder } from './project-folders';

describe('listFolder', () => {
  let calls: unknown[];

  beforeEach(() => {
    calls = [];
    mockIPC((command, args) => {
      calls.push([command, args]);
      return command === 'list_folder' ? [] : true;
    });
  });

  afterEach(() => clearMocks());

  it('asks Rust about the folder, as the other folder questions do', async () => {
    expect(await listFolder('/code')).toEqual([]);
    expect(await folderExists('C:\\code')).toBe(true);
    expect(await isGitRepository('/code')).toBe(true);
    expect(calls).toEqual([
      ['list_folder', { path: '/code' }],
      ['folder_exists', { path: 'C:\\code' }],
      ['is_git_repository', { path: '/code' }],
    ]);
  });
});

describe('createRepository', () => {
  afterEach(() => clearMocks());

  it('asks Rust to create the repository in the folder', async () => {
    let call: unknown;
    mockIPC((command, args) => {
      call = [command, args];
    });

    await createRepository('C:\\code\\my web');

    expect(call).toEqual(['git_init', { path: 'C:\\code\\my web' }]);
  });
});

describe('pickFolder', () => {
  afterEach(() => clearMocks());

  it('asks the system for a single folder', async () => {
    let call: unknown;
    mockIPC((command, args) => {
      call = [command, args];
      return null;
    });

    expect(await pickFolder('dark')).toBeNull();
    expect(call).toEqual([
      'plugin:dialog|open',
      { options: { directory: true, title: 'Abrir carpeta' } },
    ]);
  });

  it('opens it with the theme of the app and gives the window back to the system', async () => {
    const calls: unknown[] = [];
    mockWindows('main');
    mockIPC((command, args) => {
      calls.push(command === 'plugin:window|set_theme' ? (args as { value: unknown }).value : command);
      return null;
    });

    await pickFolder('dark');

    expect(calls).toEqual(['dark', 'plugin:dialog|open', null]);
  });
});
