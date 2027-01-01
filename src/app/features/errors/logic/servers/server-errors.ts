import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { Text } from '@codemirror/state';

import { OpenedErrors } from '../../../../data/files/language/type-errors';
import { LanguageId } from '../../../../data/models';
import { errorCheckFor } from '../../../../data/projects/list/error-check';
import { ProjectsStore } from '../../../../data/store/projects-store';
import { SettingsStore } from '../../../../data/store/settings-store';
import { isSamePath } from '../../../../data/values/paths/file-paths';
import { ClosedDocument, OpenText } from '../../../editor/logic/documents/contents/editor-document';
import { EditorDocuments } from '../../../editor/logic/documents/registry/editor-documents';
import { HeldFolders } from '../../../projects/logic/folders/held-folders';
import { LanguageInstalls } from '../../../settings/logic/language-installs';
import { Delay } from '../timing/delay';
import { HeldErrors } from './held-errors';
import { DiskChange } from './protocol/language-client';
import { Diagnostic, toCodeErrors } from './protocol/language-text';
import { mergeProblems, movedProblems } from './protocol/shown-problems';
import { Link, OpenFile, Session } from './server-files';
import { SERVER_KINDS, ServerKind } from './server-kinds';
import { ServerSessions } from './server-sessions';

export const TYPING_PAUSE_MS = 300;

@Injectable({ providedIn: 'root' })
export class ServerErrors {
  private readonly projectsStore = inject(ProjectsStore);
  private readonly settingsStore = inject(SettingsStore);
  private readonly documents = inject(EditorDocuments);
  private readonly languages = inject(LanguageInstalls);
  private readonly kinds = inject(SERVER_KINDS);
  private readonly folders = inject(HeldFolders);
  private readonly shown = signal<readonly OpenedErrors[]>([]);
  private readonly files = new Map<string, OpenFile>();
  private readonly held = new HeldErrors();
  private readonly closed = new Map<string, ClosedDocument>();
  private readonly typing = new Delay(TYPING_PAUSE_MS);
  private readonly sessions = new ServerSessions({
    root: () => this.root,
    installed: () => this.installed,
    diagnosed: (session, path, text, diagnostics) =>
      this.diagnosed(session, path, text, diagnostics),
    changed: (file) => this.mark(file),
    publish: () => this.publish(),
  });
  private installed: ReadonlySet<LanguageId> = new Set();
  private root: string | null = null;
  private checkedChange = 0;
  private isProjectChecked = false;

  readonly errors = this.shown.asReadonly();
  readonly failures = computed(() => this.sessions.failures());

  constructor() {
    const root = computed(() => {
      const project = this.projectsStore.activeProject();
      const original = this.projectsStore.activeOriginal();
      const checked = errorCheckFor(original, this.settingsStore.askErrorCheck()) === true;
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
    return this.sessions.pending.settled();
  }

  checked(change: number): void {
    this.checkedChange = change;
    this.isProjectChecked = true;
    this.held.forgetChecked(change);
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
      for (const session of this.sessions.all()) {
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
      this.sessions.forgetFailures();
      this.held.forgetUnless((path, source) =>
        this.kindsFor(path).some((kind) => kind.source === source),
      );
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
        this.sessions.leave(file, link);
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
    this.typing.stop();
    this.sessions.endAll();
    for (const file of this.files.values()) {
      file.links.clear();
      this.mark(file);
    }
    this.files.clear();
    this.held.clear();
    this.closed.clear();
    this.sessions.forgetFailures();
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
      this.sessions.join(file, link);
    }
  }

  private holds(file: OpenFile, link: Link): boolean {
    return this.files.get(file.path) === file && file.links.get(link.kind.source) === link;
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
        this.held.keep(source, path, result, closed);
      }
      this.sessions.leave(file, link);
    }
    links.clear();
    this.mark(file);
  }

  private schedule(): void {
    this.typing.start(() => this.flush());
  }

  private flush(): void {
    this.typing.stop();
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
    for (const session of this.sessions.all()) {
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
    this.held.forget(session.kind.source, path);
    this.mark(file);
    this.publish();
  }

  private mark(file: OpenFile): void {
    if (this.root === null) {
      return;
    }
    const results = new Map([...file.links].map(([source, { result }]) => [source, result]));
    this.documents.showProblems(this.root, file.path, file.text, mergeProblems(results, file.text));
  }

  private publish(): void {
    const next = new Map<string, OpenedErrors>(
      this.held.entries(),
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
