import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { ChangeSet, Text } from '@codemirror/state';

import { DataStore } from '../../../../data/data-store';
import {
  ServerEvent,
  sendLanguageServer,
  stopLanguageServer,
} from '../../../../data/files/language/language-server';
import { OpenedErrors, isRepeatedByHtmlCheck } from '../../../../data/files/language/type-errors';
import { ErrorSource, LanguageId } from '../../../../data/models';
import { errorCheckFor } from '../../../../data/projects/list/error-check';
import { isSamePath } from '../../../../data/values/paths/file-paths';
import { ClosedDocument, OpenText } from '../../../editor/logic/documents/contents/editor-document';
import { EditorDocuments } from '../../../editor/logic/documents/registry/editor-documents';
import { EditorProblem } from '../../../editor/logic/view/panels/editor-problems';
import { findTextChange } from '../../../editor/logic/documents/contents/text-change';
import { LanguageInstalls } from '../../../settings/logic/language-installs';
import { failureText } from '../../../../texts/failures';
import { texts } from '../../../../texts/texts';
import { HeldFolders } from '../../../projects/logic/folders/held-folders';
import { DiskChange, LanguageClient } from './language-client';
import { Diagnostic, toCodeErrors } from './language-text';
import { PendingTasks } from '../project/pending-tasks';
import { SERVER_KINDS, ServerKind } from './server-kinds';

export const TYPING_PAUSE_MS = 300;

const MAX_CRASHES = 2;

interface Link {
  kind: ServerKind;
  installation: string | null;
  session: Session | null;
  result: { text: Text; problems: EditorProblem[] } | null;
}

interface OpenFile {
  path: string;
  text: Text;
  change: number;
  links: Map<ErrorSource, Link>;
}

interface Session {
  key: string;
  kind: ServerKind;
  id: number | null;
  client: LanguageClient;
  files: Set<OpenFile>;
}

interface Held extends OpenedErrors {
  change: number;
}

type Trouble = { kind: ServerKind } & ({ what: 'crashed' } | { what: 'failed'; reason: unknown });

@Injectable({ providedIn: 'root' })
export class ServerErrors {
  private readonly store = inject(DataStore);
  private readonly documents = inject(EditorDocuments);
  private readonly languages = inject(LanguageInstalls);
  private readonly kinds = inject(SERVER_KINDS);
  private readonly folders = inject(HeldFolders);
  private readonly pending = new PendingTasks();
  private readonly shown = signal<readonly OpenedErrors[]>([]);
  private readonly troubles = signal<ReadonlyMap<ErrorSource, Trouble>>(new Map());
  private readonly files = new Map<string, OpenFile>();
  private readonly sessions = new Map<string, Session>();
  private readonly held = new Map<string, Held>();
  private readonly closed = new Map<string, ClosedDocument>();
  private readonly crashes = new Map<string, number>();
  private installed: ReadonlySet<LanguageId> = new Set();
  private root: string | null = null;
  private checkedChange = 0;
  private isProjectChecked = false;
  private pause: ReturnType<typeof setTimeout> | null = null;

  readonly errors = this.shown.asReadonly();
  readonly failures = computed(() =>
    [...this.troubles().values()].map((trouble) =>
      trouble.what === 'crashed'
        ? texts().errors.serverCrashed(trouble.kind.name)
        : texts().errors.serverFailed(trouble.kind.name, failureText(trouble.reason)),
    ),
  );

  constructor() {
    const root = computed(() => {
      const project = this.store.activeProject();
      const original = this.store.activeOriginal();
      const checked = errorCheckFor(original, this.store.askErrorCheck()) === true;
      return checked && !this.folders.affects(project!.path) ? project!.path : null;
    });
    const stopListening = this.documents.onClose((document) => {
      if (this.root !== null && isSamePath(document.project, this.root)) {
        this.closed.set(document.path, document);
      }
    });
    effect(() => {
      this.folders.changes();
      const active = root();
      const installed = this.languages.usable();
      this.documents.texts();
      untracked(() => this.sync(active, installed));
    });
    inject(DestroyRef).onDestroy(() => {
      stopListening();
      this.reset(null);
    });
  }

  stop(): Promise<void> {
    if (this.root !== null && this.folders.affects(this.root)) {
      this.reset(null);
    }
    return this.pending.settled();
  }

  checked(change: number): void {
    this.checkedChange = change;
    this.isProjectChecked = true;
    for (const [key, held] of this.held) {
      if (held.change <= change) {
        this.held.delete(key);
      }
    }
    for (const file of this.files.values()) {
      for (const link of file.links.values()) {
        if (link.installation === null) {
          void this.attach(file, link);
        }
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

  private sync(root: string | null, installed: ReadonlySet<LanguageId>): void {
    if (root !== this.root) {
      this.reset(root);
    }
    if (installed !== this.installed) {
      this.installed = installed;
      this.crashes.clear();
      this.troubles.set(new Map());
      for (const [key, { path, source }] of this.held) {
        if (!this.kindsFor(path).some((kind) => kind.source === source)) {
          this.held.delete(key);
        }
      }
    }
    if (root === null) {
      return;
    }
    const open = new Map<string, OpenText>(
      this.documents
        .openTexts()
        .filter(({ project, path }) => isSamePath(project, root) && this.kindsFor(path).length)
        .map((document) => [document.path, document]),
    );
    const gone = [...this.files.values()].filter((file) => !open.has(file.path));
    for (const file of gone) {
      this.drop(file);
    }
    let changed = gone.length > 0;
    for (const { path, text, change } of open.values()) {
      let file = this.files.get(path);
      if (!file) {
        file = { path, text, change, links: new Map() };
        this.files.set(path, file);
      } else {
        if (file.text !== text) {
          file.text = text;
          this.schedule();
        }
        if (file.change !== change) {
          file.change = change;
          this.written(file);
        }
      }
      changed = this.connect(file) || changed;
    }
    this.closed.clear();
    if (changed) {
      this.publish();
    }
  }

  private kindsFor(path: string): ServerKind[] {
    return this.kinds.filter((kind) => kind.languageIdFor(path, this.installed) !== null);
  }

  private connect(file: OpenFile): boolean {
    const wanted = this.kindsFor(file.path);
    let removed = false;
    for (const [source, link] of file.links) {
      if (!wanted.includes(link.kind)) {
        file.links.delete(source);
        this.leave(file, link);
        removed = true;
      }
    }
    if (removed) {
      this.mark(file);
    }
    for (const kind of wanted) {
      if (!file.links.has(kind.source)) {
        const link = { kind, installation: null, session: null, result: null };
        file.links.set(kind.source, link);
        void this.attach(file, link);
      }
    }
    return removed;
  }

  private reset(root: string | null): void {
    this.stopWaiting();
    for (const session of [...this.sessions.values()]) {
      this.end(session);
    }
    for (const file of this.files.values()) {
      file.links.clear();
      this.mark(file);
    }
    this.files.clear();
    this.held.clear();
    this.closed.clear();
    this.crashes.clear();
    this.troubles.set(new Map());
    this.root = root;
    this.isProjectChecked = false;
    this.publish();
  }

  private async attach(file: OpenFile, link: Link): Promise<void> {
    const root = this.root;
    if (root === null || !this.isProjectChecked) {
      return;
    }
    const installation = await link.kind.find(root, file.path).catch(() => null);
    if (installation !== null && this.holds(file, link) && !link.session) {
      link.installation = installation;
      this.join(file, link);
    }
  }

  private holds(file: OpenFile, link: Link): boolean {
    return this.files.get(file.path) === file && file.links.get(link.kind.source) === link;
  }

  private join(file: OpenFile, link: Link): void {
    const { kind } = link;
    const installation = link.installation!;
    const key = `${kind.source}\n${installation}`;
    if ((this.crashes.get(key) ?? 0) >= MAX_CRASHES) {
      return;
    }
    const session = this.sessions.get(key) ?? this.start(key, kind, installation);
    link.session = session;
    session.files.add(file);
    session.client.open(file.path, kind.languageIdFor(file.path, this.installed)!, file.text);
  }

  private start(key: string, kind: ServerKind, installation: string): Session {
    const session: Session = {
      key,
      kind,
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
    this.sessions.set(key, session);
    const listen = (event: ServerEvent) => {
      if (event.kind === 'message') {
        session.client.receive(event.message);
      } else {
        this.lost(session, { kind, what: 'crashed' });
      }
    };
    this.pending.add(
      kind.start(this.root!, installation, listen).then(
        ({ id, options }) => {
          if (this.sessions.get(key) !== session) {
            this.pending.add(stopLanguageServer(id));
            return;
          }
          session.id = id;
          session.client.start(options);
        },
        (reason) => this.lost(session, { kind, what: 'failed', reason }),
      ),
    );
    return session;
  }

  private lost(session: Session, trouble: Trouble): void {
    const { key, kind, files } = session;
    if (this.sessions.get(key) !== session) {
      return;
    }
    this.end(session);
    const crashes = (this.crashes.get(key) ?? 0) + 1;
    this.crashes.set(key, crashes);
    if (crashes >= MAX_CRASHES) {
      this.troubles.update((troubles) => new Map(troubles).set(kind.source, trouble));
    }
    for (const file of files) {
      const link = file.links.get(kind.source)!;
      link.session = null;
      link.result = null;
      this.mark(file);
      this.join(file, link);
    }
    this.publish();
  }

  private end(session: Session): void {
    this.sessions.delete(session.key);
    if (session.id !== null) {
      this.pending.add(stopLanguageServer(session.id));
    }
  }

  private drop(file: OpenFile): void {
    const { path, links } = file;
    this.files.delete(path);
    const closed = this.closed.get(path);
    for (const [source, link] of links) {
      const { result } = link;
      if (
        closed?.clean &&
        closed.change > this.checkedChange &&
        result &&
        closed.text?.eq(result.text)
      ) {
        this.held.set(`${source}\n${path}`, {
          path,
          source,
          errors: toCodeErrors(path, result.text, result.problems, source),
          change: closed.change,
        });
      }
      this.leave(file, link);
    }
    links.clear();
    this.mark(file);
  }

  private leave(file: OpenFile, { session }: Link): void {
    if (!session) {
      return;
    }
    session.files.delete(file);
    session.client.close(file.path);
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
      for (const { session } of file.links.values()) {
        session?.client.change(file.path, file.text);
      }
    }
  }

  private written(file: OpenFile): void {
    this.flush();
    for (const { session } of file.links.values()) {
      session?.client.save(file.path);
    }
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
    const link = file?.links.get(session.kind.source);
    if (!file || link?.session !== session) {
      return;
    }
    const problems = movedProblems(session.kind.problems(text, diagnostics), text, file.text);
    link.result = { text: file.text, problems };
    this.held.delete(`${session.kind.source}\n${path}`);
    this.mark(file);
    this.publish();
  }

  private mark(file: OpenFile): void {
    if (this.root === null) {
      return;
    }
    const problems = new Map<string, EditorProblem>();
    const checksHtml = !!file.links.get('web')?.result?.problems.length;
    for (const [source, { result }] of file.links) {
      for (const problem of result ? movedProblems(result.problems, result.text, file.text) : []) {
        const { from, to, code, message } = problem;
        if (source === 'angular' && checksHtml && isRepeatedByHtmlCheck(problem)) {
          continue;
        }
        const same = JSON.stringify([from, to, code, problem.problem ?? message]);
        if (problems.get(same)?.severity !== 'error') {
          problems.set(same, problem);
        }
      }
    }
    this.documents.showProblems(this.root, file.path, file.text, [...problems.values()]);
  }

  private publish(): void {
    const next = new Map<string, OpenedErrors>(
      [...this.held].map(([key, { path, source, errors }]) => [key, { path, source, errors }]),
    );
    for (const { path, links } of this.files.values()) {
      for (const [source, { result }] of links) {
        if (result) {
          next.set(`${source}\n${path}`, { path, source, errors: toCodeErrors(path, result.text, result.problems, source) });
        }
      }
    }
    const errors = [...next.values()];
    if (JSON.stringify(errors) !== JSON.stringify(untracked(this.shown))) {
      this.shown.set(errors);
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
