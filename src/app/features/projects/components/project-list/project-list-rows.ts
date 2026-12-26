import { Project } from '../../../../data/models';
import { fileName, isSamePath } from '../../../../data/values/paths/file-paths';

export interface ProjectRow {
  path: string;
  name: string;
  branch: string | null;
  missing: boolean;
  selected: boolean;
  collapsed: boolean;
}

export function buildProjectRows(
  projects: readonly Project[],
  activePath: string | null,
  branches: ReadonlyMap<string, string>,
  missingPaths: ReadonlySet<string>,
): ProjectRow[] {
  return projects.map((project) => {
    const missing = missingPaths.has(project.path);
    return {
      path: project.path,
      name: fileName(project.path),
      branch: missing ? null : (branches.get(project.path) ?? null),
      missing,
      selected: activePath !== null && isSamePath(project.path, activePath),
      collapsed: project.collapsed === true,
    };
  });
}

export function filterProjectRows(rows: readonly ProjectRow[], query: string): ProjectRow[] {
  const wanted = query.trim().toLocaleLowerCase();
  return rows.filter((row) => row.name.toLocaleLowerCase().includes(wanted));
}

export function dropIndex(middles: readonly number[], pointer: number): number {
  return middles.filter((middle) => middle < pointer).length;
}
