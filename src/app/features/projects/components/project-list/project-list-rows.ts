import { Project, ProjectIcon } from '../../../../data/models';
import { DEFAULT_PROJECT_ICON, projectColorVar } from '../../../../data/projects/list/project-appearance';
import { projectName } from '../../../../data/projects/list/project-name';
import { fileName, isSamePath } from '../../../../data/values/paths/file-paths';
import { WorktreeCard } from '../../logic/worktrees/worktree-cards';

export interface ProjectCard {
  path: string;
  folder: string;
  head: string | null;
  original: boolean;
  linked: boolean;
  open: boolean;
  missing: boolean;
  selected: boolean;
}

export interface ProjectRow {
  path: string;
  name: string;
  icon: ProjectIcon;
  colorVar: string | null;
  missing: boolean;
  selected: boolean;
  collapsed: boolean;
  cards: readonly ProjectCard[];
}

export function buildProjectRows(
  projects: readonly Project[],
  activePath: string | null,
  worktrees: ReadonlyMap<string, readonly WorktreeCard[]>,
): ProjectRow[] {
  return projects
    .filter((project) => project.worktreeOf === undefined)
    .map((project) => {
      const cards = (worktrees.get(project.path) ?? []).map((card) =>
        toProjectCard(card, activePath),
      );
      return {
        path: project.path,
        name: projectName(project.path, project),
        icon: project.icon ?? DEFAULT_PROJECT_ICON,
        colorVar: projectColorVar(project.color ?? null),
        missing: cards[0]?.missing === true,
        selected: cards.some((card) => card.selected),
        collapsed: project.collapsed === true,
        cards,
      };
    });
}

export function filterProjectRows(rows: readonly ProjectRow[], query: string): ProjectRow[] {
  const wanted = query.trim().toLocaleLowerCase();
  return rows.filter((row) => row.name.toLocaleLowerCase().includes(wanted));
}

function toProjectCard(card: WorktreeCard, activePath: string | null): ProjectCard {
  const head = card.missing ? null : (card.branch ?? card.commit);
  return {
    path: card.path,
    folder: fileName(card.path),
    head,
    original: card.main && head !== null,
    linked: !card.main,
    open: card.open,
    missing: card.missing,
    selected: activePath !== null && isSamePath(card.path, activePath),
  };
}
