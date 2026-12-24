import { FolderEntry, Project } from '../../../../data/models';
import { fileName, isSamePath } from '../../../../data/values/paths/file-paths';
import { compareNames } from '../../../../data/values/text/names';

export type SubfolderListing =
  | { kind: 'loaded'; folders: FolderEntry[] }
  | { kind: 'failed'; reason: string };

export interface FolderRow {
  path: string;
  name: string;
  selected: boolean;
}

export interface ProjectRow {
  path: string;
  name: string;
  missing: boolean;
  expanded: boolean;
  selected: boolean;
  folders: FolderRow[];
  empty: boolean;
  failure: string | null;
}

export function buildSubfolders(entries: readonly FolderEntry[]): FolderEntry[] {
  return entries
    .filter((entry) => entry.isFolder && !entry.ignored)
    .sort((first, second) => compareNames(first.name, second.name));
}

export function buildProjectRows(
  projects: readonly Project[],
  activePath: string | null,
  listings: ReadonlyMap<string, SubfolderListing>,
  missingPaths: ReadonlySet<string>,
): ProjectRow[] {
  return projects.map((project) => {
    const active = activePath !== null && isSamePath(project.path, activePath);
    const missing = missingPaths.has(project.path);
    const expanded = project.expanded && !missing;
    const listing = expanded ? listings.get(project.path) : undefined;
    const folders = (listing?.kind === 'loaded' ? listing.folders : []).map((folder) => ({
      path: folder.path,
      name: folder.name,
      selected: active && project.folder !== null && isSamePath(folder.path, project.folder),
    }));
    return {
      path: project.path,
      name: fileName(project.path),
      missing,
      expanded,
      selected: active && !folders.some((folder) => folder.selected),
      folders,
      empty: listing?.kind === 'loaded' && folders.length === 0,
      failure: listing?.kind === 'failed' ? listing.reason : null,
    };
  });
}
