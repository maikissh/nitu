import { FolderEntry, Project } from '../../../../data/models';
import { SubfolderListing, buildProjectRows, buildSubfolders } from './project-list-rows';

const entry = (name: string, isFolder = true, ignored = false): FolderEntry => ({
  name,
  path: `/code/web/${name}`,
  isFolder,
  ignored,
});

describe('buildSubfolders', () => {
  it('keeps only the folders git does not ignore, by name', () => {
    const entries = [entry('src'), entry('README.md', false), entry('dist', true, true), entry('Docs')];

    expect(buildSubfolders(entries).map((folder) => folder.name)).toEqual(['Docs', 'src']);
    expect(entries.map((folder) => folder.name)).toEqual(['src', 'README.md', 'dist', 'Docs']);
  });
});

describe('buildProjectRows', () => {
  const project: Project = { path: '/code/web', expanded: true, folder: null, tabs: [], activeTab: null };
  const listings = new Map<string, SubfolderListing>([
    ['/code/web', { kind: 'loaded', folders: [entry('docs'), entry('src')] }],
  ]);
  const none = new Set<string>();
  const row = (changes: Partial<Project>, active: string | null = '/code/web', missing = none) =>
    buildProjectRows([{ ...project, ...changes }], active, listings, missing)[0];

  it('marks the whole project when no folder is chosen', () => {
    expect(row({}).selected).toBe(true);
    expect(row({}).folders.some((folder) => folder.selected)).toBe(false);
  });

  it('marks the chosen folder instead of the project', () => {
    const chosen = row({ folder: '/code/web/src' });

    expect(chosen.selected).toBe(false);
    expect(chosen.folders.map((folder) => folder.selected)).toEqual([false, true]);
  });

  it('marks the project when the chosen folder is not on screen', () => {
    expect(row({ folder: '/code/web/src', expanded: false }).selected).toBe(true);
    expect(row({ folder: '/code/web/gone' }).selected).toBe(true);
  });

  it('marks nothing in a project that is not the active one', () => {
    const other = row({ folder: '/code/web/src' }, '/code/other');

    expect(other.selected).toBe(false);
    expect(other.folders.some((folder) => folder.selected)).toBe(false);
  });

  it('does not expand a folder that cannot be found', () => {
    const missing = row({}, '/code/web', new Set(['/code/web']));

    expect(missing).toMatchObject({ missing: true, expanded: false, folders: [], empty: false });
  });

  it('tells an empty project from one that could not be read', () => {
    const rowWith = (listing: SubfolderListing) =>
      buildProjectRows([project], null, new Map([['/code/web', listing]]), none)[0];

    expect(rowWith({ kind: 'loaded', folders: [] }).empty).toBe(true);
    expect(rowWith({ kind: 'failed', reason: 'Sin permiso' })).toMatchObject({
      empty: false,
      failure: 'Sin permiso',
    });
  });

  it('names a Windows project after its folder', () => {
    const windows: Project = { path: 'C:\\code\\web', expanded: false, folder: null, tabs: [], activeTab: null };

    expect(buildProjectRows([windows], 'c:/Code/Web', listings, none)[0]).toMatchObject({
      name: 'web',
      selected: true,
    });
  });
});
