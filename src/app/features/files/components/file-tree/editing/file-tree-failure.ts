import { failureText } from '../../../../../texts/failures';
import { texts } from '../../../../../texts/texts';

export type TreeFailure =
  | { kind: 'unsaved' }
  | { kind: 'links'; names: string[] }
  | { kind: 'error'; error: unknown };

export function treeFailureText(failure: TreeFailure | null): string | null {
  if (!failure) {
    return null;
  }
  if (failure.kind === 'links') {
    return texts().files.linksMissing(failure.names.join(', '));
  }
  return failure.kind === 'unsaved' ? texts().files.unsaved : failureText(failure.error);
}
