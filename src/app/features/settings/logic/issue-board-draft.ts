import { DataStore } from '../../../data/data-store';
import { isSameIssueBoard } from '../../../data/issues/issue-board';
import { IssueBoard } from '../../../data/models';
import { findProject } from '../../../data/projects/list/projects';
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
  const stored = findProject(store.projects(), path)?.issueBoard ?? null;
  draft.stage(`project.${path}.issueBoard`, isSameIssueBoard(board, stored) ? stored : board, stored, () =>
    store.setIssueBoard(path, board),
  );
}
