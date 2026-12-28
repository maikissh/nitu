import { Project, ProjectIcon } from '../../../../data/models';
import { DEFAULT_PROJECT_ICON, projectColorVar } from '../../../../data/projects/list/project-appearance';
import { projectName } from '../../../../data/projects/list/project-name';
import { fileName, isSamePath } from '../../../../data/values/paths/file-paths';

export interface ProjectRow {
  path: string;
  name: string;
  folder: string;
  icon: ProjectIcon;
  colorVar: string | null;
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
      name: projectName(project.path, project),
      folder: fileName(project.path),
      icon: project.icon ?? DEFAULT_PROJECT_ICON,
      colorVar: projectColorVar(project.color ?? null),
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
