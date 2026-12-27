import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { ChangeSet, Text } from '@codemirror/state';

import { DataStore } from '../../../data/data-store';
import {
  ServerEvent,
  findLanguageServer,
  sendLanguageServer,
  startLanguageServer,
  stopLanguageServer,
} from '../../../data/files/language-server';
import { CodeError } from '../../../data/models';
import { isSamePath } from '../../../data/values/paths/file-paths';
import { ClosedDocument, EditorDocuments, OpenText } from '../../editor/logic/editor-documents';
import { EditorProblem } from '../../editor/logic/editor-problems';
import { findTextChange } from '../../editor/logic/text-change';
import { DiskChange, LanguageClient } from './language-client';
import { Diagnostic, languageIdFor, toCodeErrors, toProblems } from './language-text';

export const TYPING_PAUSE_MS = 300;

const MAX_CRASHES = 2;
const CRASHED =
  'El servidor de TypeScript se ha cerrado dos veces: los errores salen solo al comprobar el proyecto.';

interface OpenFile {
  path: string;
  text: Text;
  change: number;
  installation: string | null;
  session: Session | null;
  result: { text: Text; errors: CodeError[] } | null;
}

interface Session {
  installation: string;
  id: number | null;
  client: LanguageClient;
  files: Set<OpenFile>;
}

interface Held {
  errors: CodeError[];
  change: number;
}

@Injectable({ providedIn: 'root' })
export class ServerErrors {
  private readonly store = inject(DataStore);
  private readonly documents = inject(EditorDocuments);
  private readonly shown = signal<ReadonlyMap<string, readonly CodeError[]>>(new Map());
  private readonly trouble = signal<string | null>(null);
  private readonly files = new Map<string, OpenFile>();
  private readonly sessions = new Map<string, Session>();
  private readonly held = new Map<string, Held>();
  private readonly closed = new Map<string, ClosedDocument>();
  private readonly crashes = new Map<string, number>();
  private root: string | null = null;
  private checkedChange = 0;
  private isProjectChecked = false;
  private pause: ReturnType<typeof setTimeout> | null = null;

  readonly errors = this.shown.asReadonly();
  readonly failure = this.trouble.asReadonly();

  constructor() {
    const root = computed(() => {
      const project = this.store.activeProject();
      return project?.checkErrors === true ? project.path : null;
    });
    const stopListening = this.documents.onClose((document) => {
      if (this.root !== null && isSamePath(document.project, this.root)) {
        this.closed.set(document.path, document);
      }
    });
    effect(() => {
      const active = root();
      this.documents.texts();
      untracked(() => this.sync(active));
    });
    inject(DestroyRef).onDestroy(() => {
      stopListening();
      this.reset(null);
    });
  }

  checked(change: number): void {
    this.checkedChange = change;
    this.isProjectChecked = true;
    for (const [path, held] of this.held) {
      if (held.change <= change) {
        this.held.delete(path);
      }
    }
    for (const file of this.files.values()) {
      if (file.installation === null) {
        void this.attach(file);
      }
    }
    this.publish();
  }

  filesChanged(root: string, changes: readonly DiskChange[]): void {
    if (this.root !== null && isSamePath(root, this.root)) {
      for (const session of this.sessions.values()) {
        session.client.filesChanged(changes);
      }
    }
  }

  private sync(root: string | null): void {
    if (root !== this.root) {
      this.reset(root);
    }
    if (root === null) {
      return;
    }
    const open = new Map<string, OpenText>(
      this.documents
        .openTexts()
        .filter(({ project, path }) => isSamePath(project, root) && languageIdFor(path))
        .map((document) => [document.path, document]),
    );
    const gone = [...this.files.values()].filter((file) => !open.has(file.path));
    for (const file of gone) {
      this.drop(file);
    }
    for (const { path, text, change } of open.values()) {
      const file = this.files.get(path);
      if (!file) {
        const added = { path, text, change, installation: null, session: null, result: null };
        this.files.set(path, added);
        void this.attach(added);
        continue;
      }
      if (file.text !== text) {
        file.text = text;
        this.schedule();
      }
      if (file.change !== change) {
        file.change = change;
        this.written(file);
      }
    }
    this.closed.clear();
    if (gone.length) {
      this.publish();
    }
  }

  private reset(root: string | null): void {
    this.stopWaiting();
    for (const session of [...this.sessions.values()]) {
      this.end(session);
    }
    for (const file of this.files.values()) {
      this.mark(file, []);
    }
    this.files.clear();
    this.held.clear();
    this.closed.clear();
    this.crashes.clear();
    this.trouble.set(null);
    this.root = root;
    this.isProjectChecked = false;
    this.publish();
  }

  private async attach(file: OpenFile): Promise<void> {
    const root = this.root;
    if (root === null || !this.isProjectChecked) {
      return;
    }
    const installation = await findLanguageServer(root, file.path).catch(() => null);
    if (installation !== null && this.files.get(file.path) === file && !file.session) {
      file.installation = installation;
      this.join(file);
    }
  }

  private join(file: OpenFile): void {
    const installation = file.installation!;
    if ((this.crashes.get(installation) ?? 0) >= MAX_CRASHES) {
      return;
    }
    const session = this.sessions.get(installation) ?? this.start(installation);
    file.session = session;
    session.files.add(file);
    session.client.open(file.path, languageIdFor(file.path)!, file.text);
  }

  private start(installation: string): Session {
    const session: Session = {
      installation,
      id: null,
      files: new Set(),
      client: new LanguageClient({
        root: installation,
        send: (message) => {
          if (session.id !== null) {
            void sendLanguageServer(session.id, message).catch(() => undefined);
          }
        },
        diagnosed: (path, text, diagnostics) => this.diagnosed(session, path, text, diagnostics),
      }),
    };
    this.sessions.set(installation, session);
    const listen = (event: ServerEvent) => {
      if (event.kind === 'message') {
        session.client.receive(event.message);
      } else {
        this.lost(session, CRASHED);
      }
    };
    startLanguageServer(this.root!, installation, listen).then(
      ({ id, options }) => {
        if (this.sessions.get(installation) !== session) {
          void stopLanguageServer(id).catch(() => undefined);
          return;
        }
        session.id = id;
        session.client.start(options);
      },
      (reason) => this.lost(session, `El servidor de TypeScript no funciona. ${reason}`),
    );
    return session;
  }

  private lost(session: Session, message: string): void {
    const { installation, files } = session;
    if (this.sessions.get(installation) !== session) {
      return;
    }
    this.end(session);
    const crashes = (this.crashes.get(installation) ?? 0) + 1;
    this.crashes.set(installation, crashes);
    if (crashes >= MAX_CRASHES) {
      this.trouble.set(message);
    }
    for (const file of files) {
      file.session = null;
      file.result = null;
      this.mark(file, []);
      this.join(file);
    }
    this.publish();
  }

  private end(session: Session): void {
    this.sessions.delete(session.installation);
    if (session.id !== null) {
      void stopLanguageServer(session.id).catch(() => undefined);
    }
  }

  private drop(file: OpenFile): void {
    const { path, session, result } = file;
    this.files.delete(path);
    const closed = this.closed.get(path);
    if (
      closed?.clean &&
      closed.change > this.checkedChange &&
      result &&
      closed.text?.eq(result.text)
    ) {
      this.held.set(path, { errors: result.errors, change: closed.change });
    }
    if (!session) {
      return;
    }
    session.files.delete(file);
    session.client.close(path);
    if (!session.files.size) {
      this.end(session);
    }
  }

  private schedule(): void {
    this.stopWaiting();
    this.pause = setTimeout(() => this.flush(), TYPING_PAUSE_MS);
  }

  private stopWaiting(): void {
    if (this.pause !== null) {
      clearTimeout(this.pause);
      this.pause = null;
    }
  }

  private flush(): void {
    this.stopWaiting();
    for (const file of this.files.values()) {
      file.session?.client.change(file.path, file.text);
    }
  }

  private written(file: OpenFile): void {
    this.flush();
    file.session?.client.save(file.path);
    for (const session of this.sessions.values()) {
      session.client.filesChanged([{ path: file.path, kind: 'changed' }]);
    }
  }

  private diagnosed(
    session: Session,
    path: string,
    text: Text,
    diagnostics: readonly Diagnostic[],
  ): void {
    const file = this.files.get(path);
    if (file?.session !== session) {
      return;
    }
    const problems = movedProblems(toProblems(text, diagnostics), text, file.text);
    file.result = { text: file.text, errors: toCodeErrors(path, file.text, problems) };
    this.held.delete(path);
    this.mark(file, problems);
    this.publish();
  }

  private mark(file: OpenFile, problems: readonly EditorProblem[]): void {
    if (this.root !== null) {
      this.documents.showProblems(this.root, file.path, file.text, problems);
    }
  }

  private publish(): void {
    const next = new Map<string, readonly CodeError[]>(
      [...this.held].map(([path, { errors }]) => [path, errors]),
    );
    for (const { path, result } of this.files.values()) {
      if (result) {
        next.set(path, result.errors);
      }
    }
    if (JSON.stringify([...next]) !== JSON.stringify([...untracked(this.shown)])) {
      this.shown.set(next);
    }
  }
}

function movedProblems(problems: EditorProblem[], from: Text, to: Text): EditorProblem[] {
  if (from === to || !problems.length) {
    return problems;
  }
  const changes = ChangeSet.of(findTextChange(from.toString(), to.toString()), from.length);
  return problems.map((problem) => {
    const start = changes.mapPos(problem.from, 1);
    return { ...problem, from: start, to: Math.max(start, changes.mapPos(problem.to, -1)) };
  });
}
