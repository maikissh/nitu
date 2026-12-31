import { AppData, ProjectColor, ProjectIcon } from '../../models';
import { originalProject } from '../worktrees/original-project';
import { replaceProject } from './projects';

export const PROJECT_COLORS: readonly ProjectColor[] = [
  'red',
  'orange',
  'amber',
  'lime',
  'green',
  'cyan',
  'blue',
  'violet',
  'magenta',
  'pink',
  'gray',
];

export const PROJECT_ICONS: readonly ProjectIcon[] = [
  'folder',
  'code',
  'terminal',
  'braces',
  'git-branch',
  'globe',
  'server',
  'database',
  'package',
  'book',
  'rocket',
  'star',
];

export const DEFAULT_PROJECT_ICON: ProjectIcon = 'folder';

export interface ProjectAppearance {
  color: ProjectColor | null;
  icon: ProjectIcon;
}

export function isProjectColor(value: unknown): value is ProjectColor {
  return PROJECT_COLORS.includes(value as ProjectColor);
}

export function isProjectIcon(value: unknown): value is ProjectIcon {
  return PROJECT_ICONS.includes(value as ProjectIcon);
}

export function projectColorVar(color: ProjectColor | null): string | null {
  return color && `var(--nt-sys-color-project-${color})`;
}

export function setProjectAppearance(
  data: AppData,
  path: string,
  changes: Partial<ProjectAppearance>,
): AppData | null {
  const project = originalProject(data.projects, path);
  if (!project) {
    return null;
  }
  const { color: previousColor, icon: previousIcon, ...rest } = project;
  const { color = previousColor ?? null, icon = previousIcon ?? DEFAULT_PROJECT_ICON } = changes;
  if ((color !== null && !isProjectColor(color)) || !isProjectIcon(icon)) {
    return null;
  }
  return replaceProject(data, project, {
    ...rest,
    ...(color === null ? {} : { color }),
    ...(icon === DEFAULT_PROJECT_ICON ? {} : { icon }),
  });
}
