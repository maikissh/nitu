import {
  DestroyRef,
  Injectable,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from "@angular/core";

import { DataStore } from "../../../../data/data-store";
import {
  JavaModule,
  ServerEvent,
  findLanguageServer,
  javaLoadProblem,
  removeJavaData,
  sendLanguageServer,
  startLanguageServer,
  stopLanguageServer,
  syncJavaMirror,
} from "../../../../data/files/language/language-server";
import { CodeError } from "../../../../data/models";
import { errorCheckFor } from "../../../../data/projects/list/error-check";
import { originalProject } from "../../../../data/projects/worktrees/original-project";
import {
  comparablePath,
  isSamePath,
} from "../../../../data/values/paths/file-paths";
import { pathToUri } from "../../../../data/values/paths/file-uris";
import { OpenText } from "../../../editor/logic/documents/contents/editor-document";
import { EditorDocuments } from "../../../editor/logic/documents/registry/editor-documents";
import { LanguageInstalls } from "../../../settings/logic/language-installs";
import { HeldFolders } from "../../../projects/logic/folders/held-folders";
import { failureText } from "../../../../texts/failures";
import { texts } from "../../../../texts/texts";
import {
  Mirror,
  PlacedDiagnostics,
  isJavaBuildFile,
  isJavaSource,
  placeDiagnostics,
  toJavaErrors,
  toMirror,
} from "./java-diagnostics";
import { DiskChange, LanguageClient } from "../servers/language-client";
import { toProblems } from "../servers/language-text";
import { PendingTasks } from "../project/pending-tasks";
import { TYPING_PAUSE_MS } from "../servers/server-errors";

export const JAVA_SETTLE_MS = 3000;

export const JAVA_SETTINGS = {
  java: {
    autobuild: { enabled: true },
    configuration: { updateBuildConfiguration: "automatic" },
    import: { generatesMetadataFilesAtProjectRoot: false },
  },
};

const MAX_CRASHES = 2;

type Trouble =
  | { what: "crashed" }
  | { what: "failed"; reason: unknown }
  | { what: "unloaded"; problem: unknown; hasFound: boolean };

interface Session {
  root: string;
  id: number | null;
  client: LanguageClient | null;
  where: Mirror | null;
  isReady: boolean;
  isSettled: boolean;
  hasWarnings: boolean;
  found: Map<string, PlacedDiagnostics>;
  open: Map<string, OpenText>;
  waiting: DiskChange[];
}

@Injectable({ providedIn: "root" })
export class JavaErrors {
  private readonly store = inject(DataStore);
  private readonly documents = inject(EditorDocuments);
  private readonly languages = inject(LanguageInstalls);
  private readonly held = inject(HeldFolders);
  private readonly pending = new PendingTasks();
  private readonly shown = signal<readonly CodeError[]>([]);
  private readonly detected = signal(false);
  private readonly loading = signal(false);
  private readonly trouble = signal<Trouble | null>(null);
  private readonly kept = signal<unknown>(null);
  private readonly last = new Map<string, readonly CodeError[]>();
  private session: Session | null = null;
  private root: string | null = null;
  private checkedRoot: string | null = null;
  private starting: string | null = null;
  private broken = false;
  private crashes = 0;
  private known: readonly string[] = [];
  private pause: ReturnType<typeof setTimeout> | null = null;
  private settling: ReturnType<typeof setTimeout> | null = null;

  readonly errors = this.shown.asReadonly();
  readonly active = this.detected.asReadonly();
  readonly preparing = this.loading.asReadonly();
  readonly failure = computed(() => {
    const trouble = this.trouble();
    switch (trouble?.what) {
      case "crashed":
        return texts().errors.javaCrashed;
      case "failed":
        return failureText(trouble.reason);
      case "unloaded": {
        const hint = trouble.hasFound
          ? texts().errors.javaSeeBuildFile
          : texts().errors.javaBuildInTerminal;
        return texts().errors.javaUnloaded(
          trouble.problem ? failureText(trouble.problem) : hint,
        );
      }
      default:
        return this.kept() === null ? null : failureText(this.kept());
    }
  });

  constructor() {
    const root = computed(() => {
      const project = this.store.activeProject();
      return this.languages.usable().has("java") &&
        errorCheckFor(this.store.activeOriginal(), this.store.askErrorCheck()) === true &&
        !this.held.affects(project!.path)
        ? project!.path
        : null;
    });
    effect(() => {
      this.held.changes();
      const active = root();
      this.documents.texts();
      untracked(() => this.sync(active));
    });
    effect(() => {
      const projects = this.store.projects();
      const ask = this.store.askErrorCheck();
      const installed = this.languages.installed().has("java");
      untracked(() => {
        const paths = projects.map(({ path }) => path);
        for (const path of this.known) {
          if (!paths.some((other) => isSamePath(other, path))) {
            void removeJavaData(path).then(
              () => this.kept.set(null),
              (reason) => this.kept.set(reason),
            );
          }
        }
        this.known = paths;
        for (const path of this.last.keys()) {
          const project = originalProject(projects, path);
          if (!installed || errorCheckFor(project, ask) !== true) {
            this.last.delete(path);
          }
        }
      });
    });
    inject(DestroyRef).onDestroy(() => this.reset(null));
  }

  stop(): Promise<void> {
    if (this.root !== null && this.held.affects(this.root)) {
      this.reset(null);
    }
    return this.pending.settled();
  }

  checked(root: string): void {
    this.checkedRoot = root;
    void this.begin();
  }

  filesChanged(root: string, changes: readonly DiskChange[]): void {
    const session = this.session;
    if (!session || !isSamePath(session.root, root)) {
      return;
    }
    if (!session.isReady) {
      session.waiting.push(...changes);
      return;
    }
    this.pending.add(this.pass(session, changes));
  }

  rebuild(): void {
    const session = this.session;
    if (session?.isReady && !this.trouble()) {
      void session.client!.ask("java/buildWorkspace", true);
      for (const { buildFile } of session.where!.modules) {
        session.client!.tell("java/projectConfigurationUpdate", {
          uri: pathToUri(toMirror(session.where!, buildFile)),
        });
      }
      return;
    }
    if (session && !session.isReady) {
      return;
    }
    this.end();
    this.broken = false;
    this.crashes = 0;
    this.trouble.set(null);
    void this.begin();
  }

  private sync(root: string | null): void {
    if (root !== this.root) {
      this.reset(root);
      return;
    }
    if (this.session?.client) {
      this.follow(this.session);
    }
  }

  private reset(root: string | null): void {
    if (this.root !== null && this.shown().length) {
      this.last.set(this.root, this.shown());
    }
    this.end();
    this.root = root;
    this.checkedRoot = null;
    this.starting = null;
    this.broken = false;
    this.crashes = 0;
    this.detected.set(false);
    this.trouble.set(null);
    this.shown.set((root !== null && this.last.get(root)) || []);
  }

  private async begin(): Promise<void> {
    const root = this.root;
    if (
      root === null ||
      this.checkedRoot !== root ||
      this.session ||
      this.starting === root ||
      this.broken
    ) {
      return;
    }
    this.starting = root;
    const found = await findLanguageServer("java", root, root).catch(
      () => null,
    );
    if (this.starting !== root) {
      return;
    }
    this.starting = null;
    this.detected.set(found !== null);
    if (found === null) {
      this.shown.set([]);
      return;
    }
    this.start(root);
  }

  private start(root: string): void {
    const session: Session = {
      root,
      id: null,
      client: null,
      where: null,
      isReady: false,
      isSettled: false,
      hasWarnings: false,
      found: new Map(),
      open: new Map(),
      waiting: [],
    };
    this.session = session;
    this.loading.set(true);
    const listen = (event: ServerEvent) => {
      if (event.kind === "message") {
        session.client?.receive(event.message);
      } else {
        this.lost(session);
      }
    };
    const started = startLanguageServer("java", root, root, listen).then(
      ({ id, options }) => {
        if (this.session !== session) {
          this.pending.add(stopLanguageServer(id));
          return;
        }
        const { mirror, modules } = options as {
          mirror: string;
          modules: JavaModule[];
        };
        session.id = id;
        session.where = { root, mirror, modules };
        session.client = this.client(session, mirror);
        session.client.start({
          settings: JAVA_SETTINGS,
          workspaceFolders: [pathToUri(mirror)],
          extendedClientCapabilities: { progressReportProvider: true },
        });
        this.follow(session);
      },
      (reason) => {
        if (this.session === session) {
          this.end();
          this.broken = true;
          this.trouble.set({ what: "failed", reason });
        }
      },
    );
    this.pending.add(started);
  }

  private client(session: Session, mirror: string): LanguageClient {
    return new LanguageClient({
      root: mirror,
      settings: JAVA_SETTINGS,
      send: (message) =>
        void sendLanguageServer(session.id!, message).catch(() => undefined),
      diagnosed: () => undefined,
      published: (uri, diagnostics) => {
        const placed = placeDiagnostics(session.where!, uri, diagnostics);
        if (this.session === session && placed) {
          session.found.set(uri, placed);
          this.publish(session);
          this.mark(session, placed.path);
        }
      },
      notified: (method, params) => {
        const { type, message } = (params ?? {}) as {
          type?: string;
          message?: string;
        };
        if (method !== "language/status" || this.session !== session) {
          return;
        }
        if (type === "ProjectStatus") {
          session.hasWarnings = message !== "OK";
        } else if (type === "ServiceReady") {
          this.ready(session);
        }
      },
    });
  }

  private ready(session: Session): void {
    if (session.isReady) {
      return;
    }
    session.isReady = true;
    this.loading.set(false);
    const waiting = session.waiting.splice(0);
    if (waiting.length) {
      this.pending.add(this.pass(session, waiting));
    }
    this.settling = setTimeout(() => {
      session.isSettled = true;
      this.publish(session);
    }, JAVA_SETTLE_MS);
    void this.verify(session);
  }

  private async verify(session: Session): Promise<void> {
    const projects = await session.client!.ask("workspace/executeCommand", {
      command: "java.project.getAll",
      arguments: [],
    });
    const isEmpty = Array.isArray(projects) && !projects.length;
    if (!isEmpty && !session.hasWarnings) {
      return;
    }
    const problem = await javaLoadProblem(session.root).catch(() => null);
    if (this.session === session && (isEmpty || problem)) {
      this.trouble.set({ what: "unloaded", problem, hasFound: session.found.size > 0 });
    }
  }

  private async pass(
    session: Session,
    changes: readonly DiskChange[],
  ): Promise<void> {
    const modules = await syncJavaMirror(session.root).catch(() => null);
    if (this.session !== session) {
      return;
    }
    if (modules) {
      session.where = { ...session.where!, modules };
    }
    session.client!.filesChanged(
      changes.map(({ path, kind }) => ({
        path: toMirror(session.where!, path),
        kind,
      })),
    );
  }

  private follow(session: Session): void {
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
            "java",
            document.text,
          );
        }
        this.mark(session, path);
        continue;
      }
      if (before.text !== document.text) {
        this.stopTyping();
        this.pause = setTimeout(() => this.flush(session), TYPING_PAUSE_MS);
      }
      if (before.change !== document.change) {
        this.flush(session);
        session.client!.save(toMirror(session.where!, path));
        this.filesChanged(session.root, [{ path, kind: "changed" }]);
      }
    }
  }

  private flush(session: Session): void {
    this.stopTyping();
    for (const [path, { text }] of session.open) {
      session.client!.change(toMirror(session.where!, path), text);
    }
  }

  private mark(session: Session, path: string): void {
    const document = session.open.get(path);
    if (!document) {
      return;
    }
    const found = [...session.found.values()].filter(
      (placed) => isSamePath(placed.path, path),
    );
    if (found.length) {
      const diagnostics = found.flatMap((placed) => placed.diagnostics);
      this.documents.showProblems(
        session.root,
        path,
        document.text,
        toProblems(document.text, diagnostics),
      );
    }
  }

  private publish(session: Session): void {
    const fresh = [...session.found.values()].flatMap(toJavaErrors);
    const reported = new Set(
      [...session.found.values()].map(({ path }) => comparablePath(path)),
    );
    const before = session.isSettled
      ? []
      : (this.last.get(session.root) ?? []).filter(
          ({ path }) => !reported.has(comparablePath(path)),
        );
    const errors = [...before, ...fresh];
    if (JSON.stringify(errors) !== JSON.stringify(this.shown())) {
      this.shown.set(errors);
    }
  }

  private lost(session: Session): void {
    if (this.session !== session) {
      return;
    }
    this.end();
    this.crashes += 1;
    if (this.crashes >= MAX_CRASHES) {
      this.broken = true;
      this.trouble.set({ what: "crashed" });
      return;
    }
    void this.begin();
  }

  private end(): void {
    this.stopTyping();
    if (this.settling !== null) {
      clearTimeout(this.settling);
      this.settling = null;
    }
    const session = this.session;
    this.session = null;
    this.loading.set(false);
    if (!session) {
      return;
    }
    for (const [path, { text }] of session.open) {
      this.documents.showProblems(session.root, path, text, []);
    }
    if (session.id !== null) {
      this.pending.add(stopLanguageServer(session.id));
    }
  }

  private stopTyping(): void {
    if (this.pause !== null) {
      clearTimeout(this.pause);
      this.pause = null;
    }
  }
}
