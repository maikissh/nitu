import { DataStore } from '../../../data/data-store';
import { isSameIssueBoard } from '../../../data/issues/issue-board';
import { IssueBoard } from '../../../data/models';
import { originalProject } from '../../../data/projects/worktrees/original-project';
import { SettingsDraft } from './settings-draft';

export function readIssueBoard(draft: SettingsDraft, path: string, stored: IssueBoard | null): IssueBoard | null {
  return draft.read(`project.${path}.issueBoard`, stored);
}

export function stageIssueBoard(
  draft: SettingsDraft,
  store: DataStore,
  path: string,
  board: IssueBoard | null,
): void {
  const stored = originalProject(store.projects(), path)?.issueBoard ?? null;
  draft.stage(`project.${path}.issueBoard`, isSameIssueBoard(board, stored) ? stored : board, stored, () =>
    store.setIssueBoard(path, board),
  );
}
