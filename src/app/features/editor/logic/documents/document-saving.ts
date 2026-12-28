import { Injectable, computed, inject, signal } from '@angular/core';

import { DataStore } from '../../../../data/data-store';
import { hasTab } from '../../../../data/projects/workspace/tabs';
import { fileName } from '../../../../data/values/paths/file-paths';
import { DiskOutcome } from './editor-document';
import { EditorDocuments } from './editor-documents';

export interface OpenFile {
  project: string;
  path: string;
}

interface Failure extends OpenFile {
  message: string;
}

@Injectable({ providedIn: 'root' })
export class DocumentSaving {
  private readonly store = inject(DataStore);
  private readonly documents = inject(EditorDocuments);
  private readonly conflictState = signal<OpenFile | null>(null);
  private readonly failureState = signal<Failure | null>(null);

  readonly conflict = this.conflictState.asReadonly();
  readonly failure = computed(() => {
    const failure = this.failureState();
    return failure && hasTab(this.store.projects(), failure.project, failure.path)
      ? failure.message
      : null;
  });

  save(project: string, path: string): Promise<boolean> {
    return this.run({ project, path }, 'guardar', () => this.documents.save(project, path));
  }

  overwrite(): Promise<boolean> {
    return this.answer('guardar', ({ project, path }) => this.documents.overwrite(project, path));
  }

  loadFromDisk(): Promise<boolean> {
    return this.answer('cargar', ({ project, path }) =>
      this.documents.loadFromDisk(project, path),
    );
  }

  takeDisk(project: string, path: string): Promise<boolean> {
    return this.run({ project, path }, 'cargar', () => this.documents.loadFromDisk(project, path));
  }

  cancel(): void {
    this.conflictState.set(null);
  }

  private answer(verb: string, task: (file: OpenFile) => Promise<DiskOutcome>): Promise<boolean> {
    const file = this.conflictState();
    if (!file) {
      return Promise.resolve(false);
    }
    this.conflictState.set(null);
    return this.run(file, verb, () => task(file));
  }

  private async run(
    file: OpenFile,
    verb: string,
    task: () => Promise<DiskOutcome>,
  ): Promise<boolean> {
    this.failureState.set(null);
    const outcome = await task().catch(
      (error): DiskOutcome => ({ kind: 'failed', reason: String(error) }),
    );
    if (outcome.kind === 'conflict') {
      this.conflictState.set(file);
    }
    if (outcome.kind === 'failed') {
      const message = `No se ha podido ${verb} ${fileName(file.path)}. ${outcome.reason}`;
      this.failureState.set({ ...file, message });
    }
    return outcome.kind === 'done';
  }
}
