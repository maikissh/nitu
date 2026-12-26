import { FolderEntry } from '../../../../data/models';
import { FolderListing, buildTreeRows, sortEntries } from './file-tree-rows';

const entry = (path: string, isFolder = false, ignored = false): FolderEntry => ({
  name: path.slice(path.lastIndexOf('/') + 1),
  path,
  isFolder,
  ignored,
});

describe('sortEntries', () => {
  it('puts folders first and then files, by name', () => {
    const entries = [
      entry('/a/file10'),
      entry('/a/src', true),
      entry('/a/file2'),
      entry('/a/Docs', true),
    ];

    expect(sortEntries(entries).map((sorted) => sorted.name)).toEqual([
      'Docs',
      'src',
      'file2',
      'file10',
    ]);
    expect(entries[0].name).toBe('file10');
  });
});

describe('buildTreeRows', () => {
  const listings = new Map<string, FolderListing>([
    ['/a', { kind: 'loaded', entries: [entry('/a/src', true), entry('/a/x.env', false, true)] }],
    ['/a/src', { kind: 'loaded', entries: [entry('/a/src/main.ts')] }],
  ]);
  const summary = (expanded: string[], source = listings) =>
    buildTreeRows('/a', source, new Set(expanded)).map((row) => [row.name, row.level]);

  it('shows only the first level while nothing is expanded', () => {
    expect(summary([])).toEqual([
      ['src', 1],
      ['x.env', 1],
    ]);
  });

  it('places what a folder holds right under it', () => {
    expect(summary(['/a/src'])).toEqual([
      ['src', 1],
      ['main.ts', 2],
      ['x.env', 1],
    ]);
  });

  it('says where each row sits among its siblings and whether git ignores it', () => {
    const [folder, file] = buildTreeRows('/a', listings, new Set());

    expect(folder).toMatchObject({ kind: 'folder', position: 1, siblings: 2, ignored: false });
    expect(file).toMatchObject({ kind: 'file', position: 2, siblings: 2, ignored: true });
  });

  it('tells in place that a folder is loading, empty or cannot be read', () => {
    const under = (listing?: FolderListing) => {
      const source = new Map(listings);
      if (listing) {
        source.set('/a/src', listing);
      } else {
        source.delete('/a/src');
      }
      return buildTreeRows('/a', source, new Set(['/a/src']))[1];
    };

    expect(under()).toMatchObject({ kind: 'message', name: 'Cargando…', level: 2 });
    expect(under({ kind: 'loaded', entries: [] }).name).toBe('Carpeta vacía');
    expect(under({ kind: 'failed', reason: 'Sin permiso' }).name).toBe('Sin permiso');
  });

  it('keeps Windows paths as they come', () => {
    const windows = new Map<string, FolderListing>([
      ['C:\\a', { kind: 'loaded', entries: [{ ...entry('C:\\a\\src', true), name: 'src' }] }],
    ]);

    expect(buildTreeRows('C:\\a', windows, new Set(['C:\\a\\src']))[1].level).toBe(2);
  });

  it('puts the row for a new entry where it was asked for', () => {
    const names = (folder: string, place: 'start' | 'end' | { after: string }) =>
      buildTreeRows('/a', listings, new Set(['/a/src']), { folder, isFolder: false, place }).map(
        (row) => (row.kind === 'draft' ? '?' : row.name),
      );

    expect(names('/a/src', 'start')).toEqual(['src', '?', 'main.ts', 'x.env']);
    expect(names('/a', { after: '/a/src' })).toEqual(['src', 'main.ts', '?', 'x.env']);
    expect(names('/a', 'end')).toEqual(['src', 'main.ts', 'x.env', '?']);
    expect(names('/a', { after: '/a/gone' })).toEqual(['?', 'src', 'main.ts', 'x.env']);
  });

  it('does not call a folder empty while something is being created in it', () => {
    const source = new Map(listings).set('/a/src', { kind: 'loaded', entries: [] });
    const draft = { folder: '/a/src', isFolder: true, place: 'start' as const };

    expect(buildTreeRows('/a', source, new Set(['/a/src']), draft).map((row) => row.kind)).toEqual([
      'folder',
      'draft',
      'file',
    ]);
  });
});
