import { markTreeEntry } from './file-tree-marks';
import { TreeRow } from './file-tree-rows';

describe('markTreeEntry', () => {
  const changes = [{ path: '/p/nueva', kind: 'new' as const }];
  const marks = (ignored: boolean) =>
    markTreeEntry({ id: '/p/nueva/lib.so', kind: 'file', ignored } as TreeRow, changes as never, { files: new Map(), folders: new Set(), warningFiles: new Set(), warningFolders: new Set() });

  it('does not mark as new what git ignores inside a new folder', () => {
    expect(marks(true).change).toBeNull();
    expect(marks(false).change).toBe('new');
  });
});
