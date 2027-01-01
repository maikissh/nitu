import { Injectable, inject, signal } from '@angular/core';
import { Extension, StateEffect } from '@codemirror/state';

import { DataStore } from '../../../../../data/data-store';
import { isAtOrInside, movedPath } from '../../../../../data/projects/folders/moved-paths';
import { DraftsStore } from '../../../../../data/store/drafts-store';
import { fileName, isSamePath } from '../../../../../data/values/paths/file-paths';
import { loadLanguage } from '../../view/setup/editor-languages';
import { editorTextEffects } from '../../view/setup/editor-phrases';
import { EditorViews } from '../../view/setup/editor-views';
import { DocumentEdits } from '../contents/document-edits';
import { DocumentStates } from '../contents/document-states';
import { DocumentStatus, EditorDocument, Move } from '../contents/editor-document';
import { DocumentQueue } from '../registry/document-queue';
import { OpenDocuments } from '../registry/open-documents';
import { RelocateFailure } from './relocate-failure';

@Injectable({ providedIn: 'root' })
export class DocumentMoving {
  private readonly dataStore = inject(DataStore);
  private readonly draftsStore = inject(DraftsStore);
  private readonly views = inject(EditorViews);
  private readonly documents = inject(OpenDocuments);
  private readonly edits = inject(DocumentEdits);
  private readonly states = inject(DocumentStates);
  private readonly queue = inject(DocumentQueue);
  private readonly moves: Move[] = [];
  private relocating: { project: string; from: string } | null = null;

  get count(): number {
    return this.moves.length;
  }

  isMovingAway(project: string, path: string): boolean {
    const moving = this.relocating;
    return !!moving && isSamePath(moving.project, project) && isAtOrInside(path, moving.from);
  }

  pathNow(project: string, path: string, since: number): string {
    return this.moves
      .slice(since)
      .filter((move) => isSamePath(move.project, project))
      .reduce((current, move) => movedPath(current, move.from, move.to) ?? current, path);
  }

  relocate(
    project: string,
    from: string,
    transfer: () => Promise<string>,
    revert: (moved: string) => Promise<unknown>,
  ): Promise<string> {
    return this.dataStore.holdClosing(
      this.queue.enqueue(async () => {
        this.relocating = { project, from };
        try {
          const open = this.documents.under(project, from);
          await Promise.all(open.map((document) => document.loading));
          const moved = await transfer();
          open.forEach((document) => this.edits.settle(document));
          const languages = new Map<string, Extension>();
          for (const { path } of open) {
            const next = movedPath(path, from, moved)!;
            languages.set(next, await loadLanguage(next).catch((): Extension => []));
          }
          const saved = await this.draftsStore.movePaths(project, from, moved, () => {
            this.moves.push({ project, from, to: moved });
            this.views.relocate(project, from, moved);
            this.carry(project, from, moved, languages);
          });
          if (!saved) {
            await revert(moved).catch(() => {
              throw new RelocateFailure('stuck', fileName(from));
            });
            throw this.draftsStore.hasDraftsUnder(project, moved)
              ? new RelocateFailure('drafts', fileName(moved))
              : new RelocateFailure('kept', fileName(from));
          }
          return moved;
        } finally {
          this.relocating = null;
        }
      }),
    );
  }

  private carry(
    project: string,
    from: string,
    to: string,
    languages: ReadonlyMap<string, Extension>,
  ): void {
    for (const old of this.documents.under(project, from)) {
      this.documents.remove(old);
      if (old.status() !== 'ready' || !old.state) {
        continue;
      }
      const path = movedPath(old.path, from, to)!;
      const { view } = old;
      const document: EditorDocument = {
        ...old,
        path,
        status: signal<DocumentStatus>('ready'),
        revision: signal(old.revision()),
        scroll: view?.scrollSnapshot() ?? old.scroll,
        loading: Promise.resolve(),
      };
      const extensions = this.states.extensions(document, languages.get(path) ?? []);
      const moved = old.state.update({ effects: StateEffect.reconfigure.of(extensions) }).state;
      document.state = moved.update({ effects: editorTextEffects(path) }).state;
      old.view = null;
      if (view) {
        view.setState(document.state);
        if (document.scroll) {
          view.dispatch({ effects: document.scroll });
        }
      }
      this.documents.add(document);
    }
    this.documents.touch();
  }
}
