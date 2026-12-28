import { AppData, Project } from '../../models';
import { findProject, replaceProject } from './projects';

export function errorCheckFor(project: Project | null, askErrorCheck: boolean): boolean | undefined {
  return project?.checkErrors ?? (project && !askErrorCheck ? true : undefined);
}

export function setErrorCheck(data: AppData, path: string, checkErrors: boolean): AppData | null {
  const project = findProject(data.projects, path);
  return project && typeof checkErrors === 'boolean'
    ? replaceProject(data, project, { ...project, checkErrors })
    : null;
}

export function stopAskingErrorCheck(data: AppData, path: string): AppData | null {
  const allowed = setErrorCheck(data, path, true);
  return allowed && { ...allowed, askErrorCheck: false };
}
