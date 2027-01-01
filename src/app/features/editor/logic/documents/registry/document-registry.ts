import { computed, effect, inject, signal, untracked } from '@angular/core';
import { Text } from '@codemirror/state';

import { DataStore } from '../../../../../data/data-store';
import { isAtOrInside } from '../../../../../data/projects/folders/moved-paths';
import { hasTab } from '../../../../../data/projects/workspace/tabs';
import { isSamePath } from '../../../../../data/values/paths/file-paths';
import { locale } from '../../../../../texts/texts';
import { EditorBehaviour, editorBehaviourEffects } from '../../view/setup/editor-extensions';
import { editorTextEffects } from '../../view/setup/editor-phrases';
import { EditorProblem, problemsSpec } from '../../view/panels/editor-problems';
import { EditorViews } from '../../view/setup/editor-views';
import { ClosedDocument, EditorDocument, Move, OpenText, documentKey } from '../contents/editor-document';

export abstract class DocumentRegistry {
  protected readonly store = inject(DataStore);
  protected readonly views = inject(EditorViews);
  protected readonly documents = new Map<string, EditorDocument>();
  protected readonly moves: Move[] = [];
  protected relocating: { project: string; from: string } | null = null;
  protected readonly writeCount = signal(0);

  protected readonly textCount = signal(0);
  protected readonly closeListeners = new Set<(document: ClosedDocument) => void>();
  protected lastChange = 0;

  readonly writes = this.writeCount.asReadonly();
  readonly texts = this.textCount.asReadonly();
  protected readonly behaviour = computed<EditorBehaviour>(() => ({
    lineWrapping: this.store.lineWrapping(),
    tabSize: this.store.tabSize(),
  }));
  protected queue: Promise<unknown> = Promise.resolve();
  protected checking: Promise<void> | null = null;

  constructor() {
    effect(() => {
      const projects = this.store.projects();
      untracked(() => {
        for (const [key, document] of this.documents) {
          if (!hasTab(projects, document.project, document.path)) {
            this.documents.delete(key);
            this.noteClosed(document);
          }
        }
      });
    });
    effect(() => {
      const behaviour = this.behaviour();
      untracked(() => this.reconfigure(behaviour));
    });
    effect(() => {
      locale();
      untracked(() => this.retranslate());
    });
  }

  get changes(): number {
    return this.lastChange;
  }

  openTexts(): OpenText[] {
    return [...this.documents.values()].flatMap(({ project, path, state, change, status }) =>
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
    const document = this.documents.get(documentKey(project, path));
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

  protected noteClosed({ project, path, state, saved, change }: EditorDocument): void {
    const text = state?.doc ?? null;
    const clean = !!text && !!saved?.eq(text);
    for (const listener of this.closeListeners) {
      listener({ project, path, text, clean, change });
    }
    this.touch();
  }

  protected touch(): void {
    this.textCount.update((count) => count + 1);
  }

  protected noteChange(document: EditorDocument): void {
    this.lastChange += 1;
    document.change = this.lastChange;
    this.touch();
  }

  protected reconfigure(behaviour: EditorBehaviour): void {
    const effects = editorBehaviourEffects(behaviour);
    for (const document of this.documents.values()) {
      if (document.view) {
        document.view.dispatch({ effects });
      } else if (document.state) {
        document.state = document.state.update({ effects }).state;
      }
    }
  }

  protected retranslate(): void {
    for (const document of this.documents.values()) {
      const { view, state } = document;
      if (!state) {
        continue;
      }
      const transaction = state.update({ effects: editorTextEffects(document.path) });
      document.state = transaction.state;
      if (view) {
        const scroll = view.scrollSnapshot();
        view.dispatch(transaction);
        view.dispatch({ effects: scroll });
      }
    }
  }

  protected documentsUnder(project: string, entry: string): EditorDocument[] {
    return [...this.documents.values()].filter(
      (document) => isSamePath(document.project, project) && isAtOrInside(document.path, entry),
    );
  }

  protected enqueue<T>(task: () => Promise<T>): Promise<T> {
    const result = this.queue.then(task);
    this.queue = result.catch(() => undefined);
    return result;
  }
}
