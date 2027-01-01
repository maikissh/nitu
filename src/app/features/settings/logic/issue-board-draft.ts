import { isSameIssueBoard } from '../../../data/issues/issue-board';
import { ProjectsStore } from '../../../data/store/projects-store';
import { IssueBoard } from '../../../data/models';
import { originalProject } from '../../../data/projects/worktrees/original-project';
import { SettingsDraft } from './settings-draft';

export function readIssueBoard(draft: SettingsDraft, path: string, stored: IssueBoard | null): IssueBoard | null {
  return draft.read(`project.${path}.issueBoard`, stored);
}

export function stageIssueBoard(
  draft: SettingsDraft,
  projects: ProjectsStore,
  path: string,
  board: IssueBoard | null,
): void {
  const stored = originalProject(projects.projects(), path)?.issueBoard ?? null;
  draft.stage(`project.${path}.issueBoard`, isSameIssueBoard(board, stored) ? stored : board, stored, () =>
    projects.setIssueBoard(path, board),
  );
}
