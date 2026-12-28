import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';

import { overwriteTextFile, readTextFile, saveTextFile } from './text-files';

describe('readTextFile', () => {
  let calls: unknown[];

  beforeEach(() => {
    calls = [];
    mockIPC((command, args) => {
      calls.push([command, args]);
      return { kind: 'conflict' };
    });
  });

  afterEach(() => clearMocks());

  it('asks Rust to read, save and overwrite a file', async () => {
    await readTextFile('/code/a.ts');
    expect(await saveTextFile('C:\\code\\a.ts', 'text', '4-abc')).toEqual({ kind: 'conflict' });
    await overwriteTextFile('/code/a.ts', 'text');

    expect(calls).toEqual([
      ['read_text_file', { path: '/code/a.ts' }],
      ['save_text_file', { path: 'C:\\code\\a.ts', text: 'text', expected: '4-abc' }],
      ['overwrite_text_file', { path: '/code/a.ts', text: 'text' }],
    ]);
  });
});
