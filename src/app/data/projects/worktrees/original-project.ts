import { Project } from '../../models';
import { isSamePath } from '../../values/paths/file-paths';

export function originalProject(projects: readonly Project[], path: string): Project | null {
  const find = (wanted: string) => projects.find((project) => isSamePath(project.path, wanted));
  const project = find(path);
  return (project?.worktreeOf && find(project.worktreeOf)) || (project ?? null);
}
