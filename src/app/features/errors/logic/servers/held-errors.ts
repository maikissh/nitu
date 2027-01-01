import { OpenedErrors } from '../../../../data/files/language/type-errors';
import { ErrorSource } from '../../../../data/models';
import { ClosedDocument } from '../../../editor/logic/documents/contents/editor-document';
import { toCodeErrors } from './protocol/language-text';
import { SourceResult } from './protocol/shown-problems';

interface Held extends OpenedErrors {
  change: number;
}

export class HeldErrors {
  private readonly held = new Map<string, Held>();

  keep(source: ErrorSource, path: string, result: SourceResult, closed: ClosedDocument): void {
    this.held.set(`${source}\n${path}`, {
      path,
      source,
      errors: toCodeErrors(path, result.text, result.problems, source),
      change: closed.change,
    });
  }

  forget(source: ErrorSource, path: string): void {
    this.held.delete(`${source}\n${path}`);
  }

  forgetChecked(change: number): void {
    for (const [key, held] of this.held) {
      if (held.change <= change) {
        this.held.delete(key);
      }
    }
  }

  forgetUnless(isKept: (path: string, source: ErrorSource) => boolean): void {
    for (const [key, { path, source }] of this.held) {
      if (!isKept(path, source)) {
        this.held.delete(key);
      }
    }
  }

  clear(): void {
    this.held.clear();
  }

  entries(): [string, OpenedErrors][] {
    return [...this.held].map(([key, { path, source, errors }]) => [key, { path, source, errors }]);
  }
}
