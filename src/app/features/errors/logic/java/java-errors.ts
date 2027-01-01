import {
  DestroyRef,
  Injectable,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';

import {
  JavaModule,
  ServerEvent,
  findLanguageServer,
  startLanguageServer,
  stopLanguageServer,
  syncJavaMirror,
} from '../../../../data/files/language/language-server';
import { CodeError } from '../../../../data/models';
import { errorCheckFor } from '../../../../data/projects/list/error-check';
import { ProjectsStore } from '../../../../data/store/projects-store';
import { SettingsStore } from '../../../../data/store/settings-store';
import { isSamePath } from '../../../../data/values/paths/file-paths';
import { pathToUri } from '../../../../data/values/paths/file-uris';
import { EditorDocuments } from '../../../editor/logic/documents/registry/editor-documents';
import { HeldFolders } from '../../../projects/logic/folders/held-folders';
import { LanguageInstalls } from '../../../settings/logic/language-installs';
import { DiskChange, LanguageClient } from '../servers/protocol/language-client';
import { PendingTasks } from '../timing/pending-tasks';
import { toMirror } from './diagnostics/java-diagnostics';
import { mergeFoundErrors } from './diagnostics/java-found';
import { JavaTrouble, javaFailureText } from './java-failure';
import { JavaMemory } from './java-memory';
import { JAVA_SETTINGS, createJavaClient } from './session/java-client';
import { findLoadTrouble } from './session/java-health';
import { JavaOpenFiles } from './session/java-open-files';
import { JavaSession, createJavaSession } from './session/java-session';

export { JAVA_SETTINGS };
export const JAVA_SETTLE_MS = 3000;

const MAX_CRASHES = 2;

@Injectable({ providedIn: 'root' })
export class JavaErrors {
  private readonly projectsStore = inject(ProjectsStore);
  private readonly settingsStore = inject(SettingsStore);
  private readonly documents = inject(EditorDocuments);
  private readonly languages = inject(LanguageInstalls);
  private readonly held = inject(HeldFolders);
  private readonly memory = inject(JavaMemory);
  private readonly openFiles = inject(JavaOpenFiles);
  private readonly pending = new PendingTasks();
  private readonly shown = signal<readonly CodeError[]>([]);
  private readonly detected = signal(false);
  private readonly loading = signal(false);
  private readonly trouble = signal<JavaTrouble | null>(null);
  private session: JavaSession | null = null;
  private root: string | null = null;
  private checkedRoot: string | null = null;
  private starting: string | null = null;
  private broken = false;
  private crashes = 0;
  private settling: ReturnType<typeof setTimeout> | null = null;

  readonly errors = this.shown.asReadonly();
  readonly active = this.detected.asReadonly();
  readonly preparing = this.loading.asReadonly();
  readonly failure = computed(() => javaFailureText(this.trouble(), this.memory.failure()));

  constructor() {
    const root = computed(() => {
      const project = this.projectsStore.activeProject();
      return this.languages.usable().has('java') &&
        errorCheckFor(this.projectsStore.activeOriginal(), this.settingsStore.askErrorCheck()) === true &&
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
      void session.client!.ask('java/buildWorkspace', true);
      for (const { buildFile } of session.where!.modules) {
        session.client!.tell('java/projectConfigurationUpdate', {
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
      this.followOpen(this.session);
    }
  }

  private reset(root: string | null): void {
    if (this.root !== null && this.shown().length) {
      this.memory.remember(this.root, this.shown());
    }
    this.end();
    this.root = root;
    this.checkedRoot = null;
    this.starting = null;
    this.broken = false;
    this.crashes = 0;
    this.detected.set(false);
    this.trouble.set(null);
    this.shown.set(root === null ? [] : this.memory.recall(root));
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
    const found = await findLanguageServer('java', root, root).catch(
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
    const session = createJavaSession(root);
    this.session = session;
    this.loading.set(true);
    const listen = (event: ServerEvent) => {
      if (event.kind === 'message') {
        session.client?.receive(event.message);
      } else {
        this.lost(session);
      }
    };
    const started = startLanguageServer('java', root, root, listen).then(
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
        this.followOpen(session);
      },
      (reason) => {
        if (this.session === session) {
          this.end();
          this.broken = true;
          this.trouble.set({ what: 'failed', reason });
        }
      },
    );
    this.pending.add(started);
  }

  private ready(session: JavaSession): void {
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

  private async verify(session: JavaSession): Promise<void> {
    const trouble = await findLoadTrouble(session);
    if (trouble && this.session === session) {
      this.trouble.set(trouble);
    }
  }

  private async pass(
    session: JavaSession,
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

  private lost(session: JavaSession): void {
    if (this.session !== session) {
      return;
    }
    this.end();
    this.crashes += 1;
    if (this.crashes >= MAX_CRASHES) {
      this.broken = true;
      this.trouble.set({ what: 'crashed' });
      return;
    }
    void this.begin();
  }

  private end(): void {
    this.openFiles.stopTyping();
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
    this.openFiles.close(session);
    if (session.id !== null) {
      this.pending.add(stopLanguageServer(session.id));
    }
  }

  private client(session: JavaSession, mirror: string): LanguageClient {
    return createJavaClient(session, mirror, {
      found: (uri, placed) => {
        if (this.session === session) {
          session.found.set(uri, placed);
          this.publish(session);
          this.openFiles.mark(session, placed.path);
        }
      },
      projectStatus: (isHealthy) => {
        if (this.session === session) {
          session.hasWarnings = !isHealthy;
        }
      },
      ready: () => {
        if (this.session === session) {
          this.ready(session);
        }
      },
    });
  }

  private followOpen(session: JavaSession): void {
    this.openFiles.follow(session, (path) =>
      this.filesChanged(session.root, [{ path, kind: 'changed' }]),
    );
  }

  private publish(session: JavaSession): void {
    const previous = session.isSettled ? [] : this.memory.recall(session.root);
    const errors = mergeFoundErrors([...session.found.values()], previous);
    if (JSON.stringify(errors) !== JSON.stringify(this.shown())) {
      this.shown.set(errors);
    }
  }
}
