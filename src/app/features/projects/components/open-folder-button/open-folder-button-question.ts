import { Project } from '../../../../data/models';
import { findProject } from '../../../../data/projects/list/projects';

export async function needsRepositoryQuestion(
  projects: readonly Project[],
  path: string,
  unasked: boolean,
  isRepository: (path: string) => Promise<boolean>,
): Promise<boolean> {
  return !unasked && !findProject(projects, path) && !(await isRepository(path));
}
