import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';

import { listProjectFiles, searchText } from './project-search';

describe('project search', () => {
  let calls: [string, unknown][];

  beforeEach(() => {
    calls = [];
    mockIPC((command, args) => {
      calls.push([command, args]);
      return { kind: 'cancelled' };
    });
  });

  afterEach(() => {
    clearMocks();
    vi.useRealTimers();
  });

  it('asks Rust for the files of a project', async () => {
    await listProjectFiles('C:\\code');
    await listProjectFiles('/code');

    expect(calls).toEqual([
      ['list_project_files', { root: 'C:\\code' }],
      ['list_project_files', { root: '/code' }],
    ]);
  });

  it('gives every text search a newer id, also within the same millisecond', async () => {
    vi.useFakeTimers({ now: 8_000_000_000_000 });

    expect(await searchText('/code', 'año')).toEqual({ kind: 'cancelled' });
    await searchText('/code', 'años');

    expect(calls).toEqual([
      ['search_text', { root: '/code', query: 'año', id: 8_000_000_000_000 }],
      ['search_text', { root: '/code', query: 'años', id: 8_000_000_000_001 }],
    ]);
  });
});
