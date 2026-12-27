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
    return { titleError: 'Escribe un título.' };
  }
  return {
    titleError: length > MAX_ISSUE_TITLE ? `El título no puede pasar de ${MAX_ISSUE_TITLE} caracteres.` : null,
  };
}
