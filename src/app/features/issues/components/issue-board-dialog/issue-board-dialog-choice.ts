import { Board } from '../../../../data/issues/github-issues';
import { ColumnOption, ISSUE_COLUMN_KEYS, IssueColumns } from '../../../../data/issues/issue-board';
import { texts } from '../../../../texts/texts';

export const NEW_BOARD = 'new';

export function blockedReason({ canEdit, field }: Board): string | null {
  if (!canEdit) {
    return texts().issues.noEditPermission;
  }
  if (!field) {
    return texts().issues.noStatusField;
  }
  return field.options.length < 3 ? texts().issues.fewColumns : null;
}

export function pickedColumns(
  stored: IssueColumns | null,
  options: readonly ColumnOption[],
): Partial<IssueColumns> {
  return Object.fromEntries(
    ISSUE_COLUMN_KEYS.flatMap((key) =>
      options.some(({ id }) => id === stored?.[key]) ? [[key, stored![key]]] : [],
    ),
  );
}
