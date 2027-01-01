import { failureText } from '../../../../texts/failures';
import { texts } from '../../../../texts/texts';

export type JavaTrouble =
  | { what: 'crashed' }
  | { what: 'failed'; reason: unknown }
  | { what: 'unloaded'; problem: unknown; hasFound: boolean };

export function javaFailureText(trouble: JavaTrouble | null, kept: unknown): string | null {
  switch (trouble?.what) {
    case 'crashed':
      return texts().errors.javaCrashed;
    case 'failed':
      return failureText(trouble.reason);
    case 'unloaded': {
      const hint = trouble.hasFound
        ? texts().errors.javaSeeBuildFile
        : texts().errors.javaBuildInTerminal;
      return texts().errors.javaUnloaded(trouble.problem ? failureText(trouble.problem) : hint);
    }
    default:
      return kept === null ? null : failureText(kept);
  }
}
