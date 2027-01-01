import { Injectable, computed, inject, signal } from '@angular/core';

import { ProjectsStore } from '../../../../../data/store/projects-store';
import { hasTab } from '../../../../../data/projects/workspace/tabs';
import { fileName } from '../../../../../data/values/paths/file-paths';
import { texts } from '../../../../../texts/texts';
import { failureText } from '../../../../../texts/failures';
import { DiskOutcome } from '../contents/editor-document';
import { EditorDocuments } from '../registry/editor-documents';
import { formatUnreadableReason } from './unreadable-reasons';

export interface OpenFile {
  project: string;
  path: string;
}

type Action = 'save' | 'load';

interface Failure extends OpenFile {
  action: Action;
  outcome: Extract<DiskOutcome, { kind: 'failed' | 'unreadable' }>;
}

@Injectable({ providedIn: 'root' })
export class DocumentSaving {
  private readonly projectsStore = inject(ProjectsStore);
  private readonly documents = inject(EditorDocuments);
  private readonly conflictState = signal<OpenFile | null>(null);
  private readonly failureState = signal<Failure | null>(null);

  readonly conflict = this.conflictState.asReadonly();
  readonly failure = computed(() => {
    const failure = this.failureState();
    return failure && hasTab(this.projectsStore.projects(), failure.project, failure.path)
      ? formatFailure(failure)
      : null;
  });

  save(project: string, path: string): Promise<boolean> {
    return this.run({ project, path }, 'save', () => this.documents.save(project, path));
  }

  overwrite(): Promise<boolean> {
    return this.answer('save', ({ project, path }) => this.documents.overwrite(project, path));
  }

  loadFromDisk(): Promise<boolean> {
    return this.answer('load', ({ project, path }) =>
      this.documents.loadFromDisk(project, path),
    );
  }

  takeDisk(project: string, path: string): Promise<boolean> {
    return this.run({ project, path }, 'load', () => this.documents.loadFromDisk(project, path));
  }

  cancel(): void {
    this.conflictState.set(null);
  }

  private answer(action: Action, task: (file: OpenFile) => Promise<DiskOutcome>): Promise<boolean> {
    const file = this.conflictState();
    if (!file) {
      return Promise.resolve(false);
    }
    this.conflictState.set(null);
    return this.run(file, action, () => task(file));
  }

  private async run(
    file: OpenFile,
    action: Action,
    task: () => Promise<DiskOutcome>,
  ): Promise<boolean> {
    this.failureState.set(null);
    const outcome = await task().catch(
      (error): DiskOutcome => ({ kind: 'failed', reason: error }),
    );
    if (outcome.kind === 'conflict') {
      this.conflictState.set(file);
    }
    if (outcome.kind === 'failed' || outcome.kind === 'unreadable') {
      this.failureState.set({ ...file, action, outcome });
    }
    return outcome.kind === 'done';
  }
}

function formatFailure({ action, path, outcome }: Failure): string {
  const reason =
    outcome.kind === 'failed' ? failureText(outcome.reason) : formatUnreadableReason(outcome.reason);
  const { notSaved, notLoaded } = texts().editor;
  return (action === 'save' ? notSaved : notLoaded)(fileName(path), reason);
}
