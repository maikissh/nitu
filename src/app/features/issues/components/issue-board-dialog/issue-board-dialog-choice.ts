import { Board } from '../../../../data/issues/github-issues';
import { ColumnOption, ISSUE_COLUMN_KEYS, IssueColumns } from '../../../../data/issues/issue-board';

export const NEW_BOARD = 'new';

export function blockedReason({ canEdit, field }: Board): string | null {
  if (!canEdit) {
    return 'No tienes permiso para editarlo';
  }
  if (!field) {
    return 'No tiene el campo «Status»';
  }
  return field.options.length < 3 ? 'Su «Status» tiene menos de tres columnas' : null;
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
