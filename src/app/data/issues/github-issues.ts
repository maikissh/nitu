import { invoke } from '@tauri-apps/api/core';

import { ColumnOption } from './issue-board';

export interface Repository {
  owner: string;
  name: string;
}

export type GithubProblem = 'no-repository' | 'no-remote' | 'no-gh' | 'no-session' | 'no-scope';

export type GithubAnswer<T> = { status: 'ready'; repository: Repository; value: T } | { status: GithubProblem };

export interface StatusField {
  id: string;
  options: ColumnOption[];
}

export interface Board {
  id: string;
  number: number;
  title: string;
  url: string;
  linked: boolean;
  canEdit: boolean;
  field: StatusField | null;
}

export interface CreatedBoard {
  board: Board;
  linkFailure: string | null;
  public: boolean;
}

export interface Issue {
  number: number;
  title: string;
  body: string;
  url: string;
  closed: boolean;
  closedAt: string | null;
  labels: string[];
  assignees: string[];
  status: string | null;
}

export interface BoardIssues {
  id: string;
  number: number;
  title: string;
  url: string;
  field: StatusField | null;
  issues: Issue[];
}

export type IssueKind = 'feature' | 'bug';

export interface IssueDraft {
  title: string;
  body: string;
  kind: IssueKind;
}

export interface IssueDestination {
  board: string;
  field: string;
  column: string;
}

export interface Placement {
  item: string | null;
  failure: string | null;
}

export type Creation =
  | { result: 'created'; id: string; issue: Issue; placement: Placement }
  | { result: 'unknown'; message: string };

export interface Started {
  issue: Issue;
  warning: string | null;
}

export function startGithubIssue(
  project: string,
  destination: IssueDestination,
  number: number,
): Promise<GithubAnswer<Started>> {
  return invoke('start_github_issue', { project, destination, number });
}

export function finishGithubIssue(
  project: string,
  destination: IssueDestination,
  number: number,
): Promise<GithubAnswer<null>> {
  return invoke('finish_github_issue', { project, destination, number });
}

export function readGithubAccess(project: string, searchAgain: boolean): Promise<GithubAnswer<null>> {
  return invoke('github_access', { project, searchAgain });
}

export function readGithubBoards(project: string, searchAgain: boolean): Promise<GithubAnswer<Board[]>> {
  return invoke('github_boards', { project, searchAgain });
}

export function readBoardIssues(
  project: string,
  board: string,
  searchAgain: boolean,
): Promise<GithubAnswer<BoardIssues | null>> {
  return invoke('github_board_issues', { project, board, searchAgain });
}

export function createGithubBoard(project: string, title: string): Promise<GithubAnswer<CreatedBoard>> {
  return invoke('create_github_board', { project, title });
}

export function linkGithubBoard(project: string, board: string): Promise<GithubAnswer<null>> {
  return invoke('link_github_board', { project, board });
}

export function createGithubIssue(
  project: string,
  destination: IssueDestination,
  draft: IssueDraft,
  check: boolean,
): Promise<GithubAnswer<Creation>> {
  return invoke('create_github_issue', { project, destination, draft, check });
}

export function placeGithubIssue(
  project: string,
  destination: IssueDestination,
  issue: string,
  item: string | null,
): Promise<GithubAnswer<Placement>> {
  return invoke('place_github_issue', { project, destination, issue, item });
}
