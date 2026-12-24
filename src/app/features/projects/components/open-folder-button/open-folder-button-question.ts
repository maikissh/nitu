import { Project } from '../../../../data/models';
import { findProject } from '../../../../data/projects/projects';

export async function needsRepositoryQuestion(
  projects: readonly Project[],
  path: string,
  isRepository: (path: string) => Promise<boolean>,
): Promise<boolean> {
  return !findProject(projects, path) && !(await isRepository(path));
}
