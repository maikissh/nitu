import { AppData, Project } from '../../models';
import { fileName } from '../../values/paths/file-paths';
import { originalProject } from '../worktrees/original-project';
import { replaceProject } from './projects';

export const MAX_PROJECT_NAME = 60;

export function projectName(path: string, project?: Pick<Project, 'name'> | null): string {
  return project?.name ?? fileName(path);
}

export function setProjectName(data: AppData, path: string, name: string): AppData | null {
  const project = originalProject(data.projects, path);
  if (!project) {
    return null;
  }
  const { name: _, ...rest } = project;
  const trimmed = name.trim().slice(0, MAX_PROJECT_NAME).trim();
  return replaceProject(data, project, {
    ...rest,
    ...(trimmed && trimmed !== fileName(project.path) ? { name: trimmed } : {}),
  });
}
