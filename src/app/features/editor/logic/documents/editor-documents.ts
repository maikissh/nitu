import { Injectable, signal } from '@angular/core';
import { Extension, StateEffect } from '@codemirror/state';

import { formatTextContents } from '../../../../data/files/contents/text-contents';
import { overwriteTextFile, saveTextFile } from '../../../../data/files/contents/text-files';
import { FileContents, SaveResult } from '../../../../data/models';
import { movedPath } from '../../../../data/projects/folders/moved-paths';
import { hasTab } from '../../../../data/projects/workspace/tabs';
import { fileName, isSamePath } from '../../../../data/values/paths/file-paths';
import { loadLanguage } from '../view/editor-languages';
import { findTextChange } from './text-change';
import { formatUnreadableReason } from './unreadable-reasons';
import { DiskOutcome, DocumentStatus, EditorDocument, documentKey } from './editor-document';
import { isMissing, readDisk } from './disk-reading';
import { DocumentWatch } from './document-watch';

type Send = (path: string, text: string, fingerprint: string) => Promise<SaveResult>;

const DONE: DiskOutcome = { kind: 'done' };

@Injectable({ providedIn: 'root' })
export class EditorDocuments extends DocumentWatch {
  edit(document: EditorDocument, content: string): void {
    const { state, view } = document;
    const current = state?.doc.toString();
    if (!state || current === undefined || current === content) {
      return;
    }
    const transaction = state.update({ changes: findTextChange(current, content) });
    if (view) {
      view.dispatch(transaction);
      return;
    }
    document.state = transaction.state;
    this.keepUnsaved(document, transaction.state.doc);
    this.touch();
  }

  save(project: string, path: string): Promise<DiskOutcome> {
    return this.writeInTurn(project, path, saveTextFile);
  }

  overwrite(project: string, path: string): Promise<DiskOutcome> {
    return this.writeInTurn(project, path, (target, text) => overwriteTextFile(target, text));
  }

  relocate(
    project: string,
    from: string,
    transfer: () => Promise<string>,
    revert: (moved: string) => Promise<unknown>,
  ): Promise<string> {
    return this.store.holdClosing(
      this.enqueue(async () => {
        this.relocating = { project, from };
        try {
          const open = this.documentsUnder(project, from);
          await Promise.all(open.map((document) => document.loading));
          const moved = await transfer();
          const languages = new Map<string, Extension>();
          for (const { path } of open) {
            const next = movedPath(path, from, moved)!;
            languages.set(next, await loadLanguage(next).catch((): Extension => []));
          }
          const saved = await this.store.movePaths(project, from, moved, () => {
            this.moves.push({ project, from, to: moved });
            this.views.relocate(project, from, moved);
            this.carry(project, from, moved, languages);
          });
          if (!saved) {
            await revert(moved).catch(() => {
              throw `No se han podido guardar las pestañas y «${fileName(from)}» se ha quedado en la ruta nueva.`;
            });
            throw this.store.hasDraftsUnder(project, moved)
              ? `Hay cambios sin guardar en una pestaña que ya apuntaba a «${fileName(moved)}»: guárdala o ciérrala antes.`
              : `No se han podido guardar las pestañas: «${fileName(from)}» sigue en su sitio.`;
          }
          return moved;
        } finally {
          this.relocating = null;
        }
      }),
    );
  }

  loadFromDisk(project: string, path: string): Promise<DiskOutcome> {
    return this.enqueue(async (): Promise<DiskOutcome> => {
      const document = this.open(project, path);
      await document.loading;
      const { file, language, stamp } = await readDisk(path);
      if (file?.kind !== 'text') {
        return { kind: 'failed', reason: formatUnreadableReason(file?.reason ?? 'failed') };
      }
      this.replace(document, file, language);
      document.stamp = stamp;
      await this.store.discardDraft(project, path);
      return DONE;
    });
  }

  private writeInTurn(project: string, path: string, send: Send): Promise<DiskOutcome> {
    const since = this.moves.length;
    return this.store.holdClosing(
      this.enqueue(() => this.write(project, this.pathNow(project, path, since), send)),
    );
  }

  private pathNow(project: string, path: string, since: number): string {
    return this.moves
      .slice(since)
      .filter((move) => isSamePath(move.project, project))
      .reduce((current, move) => movedPath(current, move.from, move.to) ?? current, path);
  }

  private carry(
    project: string,
    from: string,
    to: string,
    languages: ReadonlyMap<string, Extension>,
  ): void {
    for (const old of this.documentsUnder(project, from)) {
      this.documents.delete(documentKey(old.project, old.path));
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
      const extensions = this.extensions(document, languages.get(path) ?? []);
      document.state = old.state.update({ effects: StateEffect.reconfigure.of(extensions) }).state;
      old.view = null;
      if (view) {
        view.setState(document.state);
        if (document.scroll) {
          view.dispatch({ effects: document.scroll });
        }
      }
      this.documents.set(documentKey(document.project, path), document);
    }
    this.touch();
  }

  private async write(project: string, path: string, send: Send): Promise<DiskOutcome> {
    const document = this.open(project, path);
    await document.loading;
    if (!this.store.hasDraft(project, path)) {
      const disk = await readDisk(path);
      if (!isMissing(disk.file) || !document.state) {
        this.apply(document, disk);
        return DONE;
      }
    }
    if (!document.state) {
      return { kind: 'failed', reason: formatUnreadableReason('failed') };
    }
    const doc = document.state.doc;
    const text = formatTextContents(doc.toString(), document.format);
    const previous = document.saved;
    document.saved = null;
    this.keepUnsaved(document, doc);
    await this.store.flushDrafts();
    let result: SaveResult;
    try {
      result = await send(path, text, document.fingerprint);
    } catch (error) {
      document.saved = previous;
      return { kind: 'failed', reason: String(error) };
    }
    if (result.kind === 'conflict') {
      document.saved = previous;
      return { kind: 'conflict' };
    }
    document.fingerprint = result.fingerprint;
    document.saved = doc;
    document.stamp = null;
    this.forgetNewer(document);
    this.noteChange(document);
    this.writeCount.update((count) => count + 1);
    if (hasTab(this.store.projects(), project, path)) {
      this.keepUnsaved(document, document.state.doc);
    }
    await this.updateCopies(document, { kind: 'text', text, fingerprint: result.fingerprint });
    return DONE;
  }

  private async updateCopies(source: EditorDocument, file: FileContents): Promise<void> {
    for (const copy of this.documents.values()) {
      if (copy === source || !isSamePath(copy.path, source.path)) {
        continue;
      }
      await copy.loading;
      const language = await loadLanguage(copy.path).catch((): Extension => []);
      if (!this.store.hasDraft(copy.project, copy.path)) {
        this.apply(copy, { file, language, stamp: null });
      }
    }
  }
}
