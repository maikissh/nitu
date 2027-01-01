import { Injectable, inject } from '@angular/core';

import { isSamePath } from '../../../../../data/values/paths/file-paths';
import { EditorDocuments } from '../../../../editor/logic/documents/registry/editor-documents';
import { toProblems } from '../../servers/protocol/language-text';
import { TYPING_PAUSE_MS } from '../../servers/server-errors';
import { Delay } from '../../timing/delay';
import { isJavaBuildFile, isJavaSource, toMirror } from '../diagnostics/java-diagnostics';
import { diagnosticsFor } from '../diagnostics/java-found';
import { JavaSession } from './java-session';

@Injectable({ providedIn: 'root' })
export class JavaOpenFiles {
  private readonly documents = inject(EditorDocuments);
  private pause: Delay | null = null;

  follow(session: JavaSession, saved: (path: string) => void): void {
    const open = new Map(
      this.documents
        .openTexts()
        .filter(
          ({ project, path }) =>
            isSamePath(project, session.root) &&
            (isJavaSource(path) || isJavaBuildFile(path)),
        )
        .map((document) => [document.path, document]),
    );
    for (const path of session.open.keys()) {
      if (!open.has(path)) {
        session.open.delete(path);
        session.client!.close(toMirror(session.where!, path));
      }
    }
    for (const [path, document] of open) {
      const before = session.open.get(path);
      session.open.set(path, document);
      if (!before) {
        if (isJavaSource(path)) {
          session.client!.open(
            toMirror(session.where!, path),
            'java',
            document.text,
          );
        }
        this.mark(session, path);
        continue;
      }
      if (before.text !== document.text) {
        this.typing().start(() => this.flush(session));
      }
      if (before.change !== document.change) {
        this.flush(session);
        session.client!.save(toMirror(session.where!, path));
        saved(path);
      }
    }
  }

  private flush(session: JavaSession): void {
    this.stopTyping();
    for (const [path, { text }] of session.open) {
      session.client!.change(toMirror(session.where!, path), text);
    }
  }

  mark(session: JavaSession, path: string): void {
    const document = session.open.get(path);
    if (!document) {
      return;
    }
    const diagnostics = diagnosticsFor([...session.found.values()], path);
    if (diagnostics) {
      this.documents.showProblems(
        session.root,
        path,
        document.text,
        toProblems(document.text, diagnostics),
      );
    }
  }

  close(session: JavaSession): void {
    for (const [path, { text }] of session.open) {
      this.documents.showProblems(session.root, path, text, []);
    }
  }

  stopTyping(): void {
    this.pause?.stop();
  }

  private typing(): Delay {
    return (this.pause ??= new Delay(TYPING_PAUSE_MS));
  }
}
