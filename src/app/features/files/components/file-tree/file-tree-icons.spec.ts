import { treeIcon } from './file-tree-icons';
import { TreeRow } from './file-tree-rows';

describe('treeIcon', () => {
  const icon = (kind: TreeRow['kind'], name: string, expanded = false) =>
    treeIcon({ kind, name, expanded } as TreeRow);

  it('tells folders from files and files by their extension', () => {
    expect(icon('folder', 'src')).toBe('folder');
    expect(icon('folder', 'src', true)).toBe('folder-open');
    expect(icon('file', 'app.TS')).toBe('file-code');
    expect(icon('file', 'package.json')).toBe('file-braces');
    expect(icon('file', 'README.md')).toBe('file-text');
    expect(icon('file', '.gitignore')).toBe('file');
    expect(icon('message', 'Cargando…')).toBeNull();
  });
});
