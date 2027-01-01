import { Injectable, effect, inject, signal, untracked } from '@angular/core';
import { Text } from '@codemirror/state';

import { isAtOrInside } from '../../../../../data/projects/folders/moved-paths';
import { hasTab } from '../../../../../data/projects/workspace/tabs';
import { ProjectsStore } from '../../../../../data/store/projects-store';
import { isSamePath } from '../../../../../data/values/paths/file-paths';
import { EditorProblem, problemsSpec } from '../../view/panels/editor-problems';
import { ClosedDocument, EditorDocument, OpenText, documentKey } from '../contents/editor-document';

@Injectable({ providedIn: 'root' })
export class OpenDocuments {
  private readonly projectsStore = inject(ProjectsStore);
  private readonly documents = new Map<string, EditorDocument>();
  private readonly textCount = signal(0);
  private readonly closeListeners = new Set<(document: ClosedDocument) => void>();
  private lastChange = 0;

  readonly texts = this.textCount.asReadonly();

  constructor() {
    effect(() => {
      const projects = this.projectsStore.projects();
      untracked(() => {
        for (const document of this.all()) {
          if (!hasTab(projects, document.project, document.path)) {
            this.remove(document);
            this.noteClosed(document);
          }
        }
      });
    });
  }

  get changes(): number {
    return this.lastChange;
  }

  all(): EditorDocument[] {
    return [...this.documents.values()];
  }

  find(project: string, path: string): EditorDocument | undefined {
    return this.documents.get(documentKey(project, path));
  }

  add(document: EditorDocument): void {
    this.documents.set(documentKey(document.project, document.path), document);
  }

  remove({ project, path }: EditorDocument): void {
    this.documents.delete(documentKey(project, path));
  }

  under(project: string, entry: string): EditorDocument[] {
    return this.all().filter(
      (document) => isSamePath(document.project, project) && isAtOrInside(document.path, entry),
    );
  }

  openTexts(): OpenText[] {
    return this.all().flatMap(({ project, path, state, change, status }) =>
      state && untracked(status) === 'ready' ? [{ project, path, text: state.doc, change }] : [],
    );
  }

  onClose(listener: (document: ClosedDocument) => void): () => void {
    this.closeListeners.add(listener);
    return () => this.closeListeners.delete(listener);
  }

  showProblems(
    project: string,
    path: string,
    text: Text,
    problems: readonly EditorProblem[],
  ): void {
    const document = this.find(project, path);
    if (!document?.state || document.state.doc !== text) {
      return;
    }
    const spec = problemsSpec(document.state, problems);
    if (!spec) {
      return;
    }
    if (document.view) {
      document.view.dispatch(spec);
    } else {
      document.state = document.state.update(spec).state;
    }
  }

  touch(): void {
    this.textCount.update((count) => count + 1);
  }

  noteChange(document: EditorDocument): void {
    this.lastChange += 1;
    document.change = this.lastChange;
    this.touch();
  }

  private noteClosed({ project, path, state, saved, change }: EditorDocument): void {
    const text = state?.doc ?? null;
    const clean = !!text && !!saved?.eq(text);
    for (const listener of this.closeListeners) {
      listener({ project, path, text, clean, change });
    }
    this.touch();
  }
}
