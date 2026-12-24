import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';

import { folderExists, isGitRepository, listFolder, pickFolder } from './project-folders';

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

describe('pickFolder', () => {
  afterEach(() => clearMocks());

  it('asks the system for a single folder', async () => {
    let call: unknown;
    mockIPC((command, args) => {
      call = [command, args];
      return null;
    });

    expect(await pickFolder()).toBeNull();
    expect(call).toEqual([
      'plugin:dialog|open',
      { options: { directory: true, title: 'Abrir carpeta' } },
    ]);
  });
});
