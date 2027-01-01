import { Injectable, inject, signal } from '@angular/core';

import { cancelTypeCheck } from '../../../../data/files/language/type-errors';
import { EditorDocuments } from '../../../editor/logic/documents/registry/editor-documents';
import { LanguageInstalls } from '../../../settings/logic/language-installs';
import { JavaErrors } from '../java/java-errors';
import { ServerErrors } from '../servers/server-errors';
import { CheckedProject, Run, checkProject, failedCheck } from './type-check';

@Injectable({ providedIn: 'root' })
export class CheckRunner {
  private readonly documents = inject(EditorDocuments);
  private readonly server = inject(ServerErrors);
  private readonly languages = inject(LanguageInstalls);
  private readonly java = inject(JavaErrors);
  private readonly results = signal<ReadonlyMap<string, CheckedProject>>(new Map());
  private readonly running = signal<string | null>(null);
  private run: Run | null = null;
  private wanted = false;
  private draining = false;
  private drained: Promise<void> = Promise.resolve();
  private lastId = Date.now();

  readonly states = this.results.asReadonly();
  readonly checkingRoot = this.running.asReadonly();

  get current(): Run | null {
    return this.run;
  }

  get finished(): Promise<void> {
    return this.drained;
  }

  async request(target: () => string | null): Promise<void> {
    this.wanted = true;
    if (this.draining) {
      return;
    }
    this.draining = true;
    try {
      while (this.wanted) {
        this.wanted = false;
        const root = target();
        if (root !== null) {
          this.drained = this.check(root);
          await this.drained;
        }
      }
    } finally {
      this.draining = false;
    }
  }

  cancel(run: Run): Promise<void> {
    run.cancelled = true;
    return cancelTypeCheck(run.id).catch(() => undefined);
  }

  forget(isKept: (root: string) => boolean): void {
    if (this.run && !isKept(this.run.root)) {
      void this.cancel(this.run);
    }
    this.results.update((states) => new Map([...states].filter(([root]) => isKept(root))));
  }

  private async check(root: string): Promise<void> {
    const run: Run = { root, id: ++this.lastId, cancelled: false, typed: false };
    this.run = run;
    this.running.set(root);
    const change = this.documents.changes;
    const previous = this.results().get(root);
    try {
      await this.languages.loaded;
      if (run.cancelled) {
        return;
      }
      const checked = await checkProject(run, this.languages.usable(), previous);
      if (checked) {
        this.keep(root, checked, change);
      }
    } catch (error) {
      if (!run.cancelled) {
        this.keep(root, failedCheck(previous, error), change);
      }
    } finally {
      this.run = null;
      this.running.set(null);
    }
  }

  private keep(root: string, checked: CheckedProject, change: number): void {
    this.results.update((states) => new Map(states).set(root, checked));
    this.server.checked(change);
    this.java.checked(root);
  }
}
