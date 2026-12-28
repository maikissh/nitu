import { isSamePath } from '../../values/paths/file-paths';

interface DraftKey {
  project: string;
  path: string;
}

export function findDraft<T extends DraftKey>(
  drafts: readonly T[],
  project: string,
  path: string,
): T | null {
  return drafts.find((draft) => isDraftOf(draft, project, path)) ?? null;
}

export function putDraft<T extends DraftKey>(drafts: readonly T[], draft: T): T[] {
  const previous = findDraft(drafts, draft.project, draft.path);
  if (!previous) {
    return [...drafts, draft];
  }
  const next = { ...draft, project: previous.project, path: previous.path };
  return drafts.map((item) => (item === previous ? next : item));
}

export function removeDraft<T extends DraftKey>(
  drafts: readonly T[],
  project: string,
  path: string,
): T[] {
  return drafts.filter((draft) => !isDraftOf(draft, project, path));
}

export function hasProjectDrafts(drafts: readonly DraftKey[], project: string): boolean {
  return drafts.some((draft) => isSamePath(draft.project, project));
}

function isDraftOf(draft: DraftKey, project: string, path: string): boolean {
  return isSamePath(draft.project, project) && isSamePath(draft.path, path);
}
