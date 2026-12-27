import { AppData } from '../models';
import { findProject, replaceProject } from './projects';

export function setErrorCheck(data: AppData, path: string, checkErrors: boolean): AppData | null {
  const project = findProject(data.projects, path);
  return project && typeof checkErrors === 'boolean'
    ? replaceProject(data, project, { ...project, checkErrors })
    : null;
}
