import { texts } from '../../../../texts/texts';

export const MAX_ISSUE_TITLE = 256;

export interface IssueFormValues {
  title: string;
}

export interface IssueFormValidation {
  titleError: string | null;
}

export function validateIssueForm({ title }: IssueFormValues): IssueFormValidation {
  const length = [...title.trim()].length;
  if (length === 0) {
    return { titleError: texts().issues.emptyTitle };
  }
  return {
    titleError: length > MAX_ISSUE_TITLE ? texts().issues.titleTooLong(MAX_ISSUE_TITLE) : null,
  };
}
