import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';

import { DataStore } from '../../../../data/data-store';
import { statFiles } from '../../../../data/files/contents/text-files';
import {
  buildErrorMarks,
  cancelTypeCheck,
  checkTypeConfig,
  checkWebFiles,
  findTypeConfigs,
  mergeErrors,
} from '../../../../data/files/language/type-errors';
import { CodeError, ErrorSource, LanguageId, TypeSetup } from '../../../../data/models';
import { errorCheckFor } from '../../../../data/projects/list/error-check';
import { originalProject } from '../../../../data/projects/worktrees/original-project';
import { languageOfPath } from '../../../../data/settings/languages/languages';
import { isGitRepository } from '../../../../data/projects/folders/project-folders';
import { listProjectFiles } from '../../../../data/search/project-search';
import { isSamePath, joinPath } from '../../../../data/values/paths/file-paths';
import { ProjectChanges } from '../../../changes/logic/project-changes';
import { EditorDocuments } from '../../../editor/logic/documents/registry/editor-documents';
import { LanguageInstalls } from '../../../settings/logic/language-installs';
import { HeldFolders } from '../../../projects/logic/folders/held-folders';
import { Signature, diskChanges } from './disk-changes';
import { JavaErrors } from '../java/java-errors';
import { ServerErrors } from '../servers/server-errors';

export const CHANGES_PAUSE_MS = 2500;

export interface CheckedProject {
  setup: TypeSetup['status'] | 'off' | null;
  results: ReadonlyMap<string, readonly CodeError[]>;
  missing: readonly string[];
  angularMissing: readonly string[];
  web: readonly CodeError[];
  failure: unknown;
}

type Typed = Omit<CheckedProject, 'web'>;

const WEB_LANGUAGES: readonly LanguageId[] = ['html', 'css', 'scss'];
const NOTHING_TYPED: Typed = {
  setup: 'off',
  results: new Map(),
  missing: [],
  angularMissing: [],
  failure: null,
};

interface Run {
  root: string;
  id: number;
  cancelled: boolean;
  typed: boolean;
}

@Injectable({ providedIn: 'root' })
export class ProjectErrors {
  private readonly store = inject(DataStore);
  private readonly changes = inject(ProjectChanges);
  private readonly documents = inject(EditorDocuments);
  private readonly server = inject(ServerErrors);
  private readonly languages = inject(LanguageInstalls);
  private readonly java = inject(JavaErrors);
  private readonly held = inject(HeldFolders);
  private readonly states = signal<ReadonlyMap<string, CheckedProject>>(new Map());
  private readonly signatures = new Map<string, string>();
  private readonly reading = new Set<string>();
  private readonly readAgain = new Set<string>();
  private run: Run | null = null;
  private wanted = false;
  private draining = false;
  private drained: Promise<void> = Promise.resolve();
  private observing = false;
  private lastId = Date.now();
  private pause: ReturnType<typeof setTimeout> | null = null;

  readonly root = computed(() => {
    const path = this.store.activeProject()?.path;
    return path === undefined || this.held.affects(path) ? null : path;
  });
  readonly enabled = computed(() =>
    errorCheckFor(this.store.activeOriginal(), this.store.askErrorCheck()),
  );
  readonly current = computed(() => {
    const root = this.root();
    return root !== null && this.enabled() === true ? (this.states().get(root) ?? null) : null;
  });
  private readonly checkingRoot = signal<string | null>(null);
  readonly checking = computed(
    () => this.enabled() === true && (this.current() === null || this.checkingRoot() === this.root()),
  );
  readonly javaActive = this.java.active;
  readonly preparingJava = this.java.preparing;
  readonly serverFailures = computed(() => {
    const java = this.java.failure();
    return java ? [...this.server.failures(), java] : this.server.failures();
  });
  readonly files = computed(() => {
    const root = this.root();
    const current = this.current();
    if (root === null || this.enabled() !== true) {
      return [];
    }
    const installed = this.languages.usable();
    const isShown = ({ path, source }: { path: string; source: ErrorSource }) =>
      installed.has(
        source === 'angular' || source === 'java' ? source : (languageOfPath(path) ?? 'typescript'),
      );
    const checked = installed.has('typescript') ? [...(current?.results.values() ?? [])] : [];
    return mergeErrors(
      root,
      [...checked, current?.web ?? [], this.java.errors()].map((errors) => errors.filter(isShown)),
      this.server.errors().filter(isShown),
    );
  });
  readonly count = computed(() =>
    this.files()
      .flatMap((file) => file.errors)
      .filter((error) => error.severity === 'error').length,
  );
  readonly marks = computed(() => buildErrorMarks(this.root() ?? '', this.files()));

  constructor() {
    effect(() => {
      const root = this.root();
      const enabled = this.enabled();
      this.held.changes();
      untracked(() => this.follow(root, enabled === true));
    });
    effect(() => {
      const projects = this.store.projects();
      const ask = this.store.askErrorCheck();
      untracked(() =>
        this.forget((root) =>
          projects.some((project) => isSamePath(project.path, root)) &&
          errorCheckFor(originalProject(projects, root), ask) === true,
        ),
      );
    });
    let installed: ReadonlySet<LanguageId> | null = null;
    void this.languages.loaded.then(() => (installed = this.languages.usable()));
    effect(() => {
      const next = this.languages.usable();
      if (installed !== null && next !== installed) {
        installed = next;
        untracked(() => this.reinstalled(next.has('typescript')));
      }
    });
    effect(() => {
      if (this.documents.writes() > 0) {
        untracked(() => void this.recheck());
      }
    });
    effect(() => {
      if (this.changes.reads() > 0) {
        untracked(() => void this.observe());
      }
    });
    const onFocus = () => void this.onFocus();
    window.addEventListener('focus', onFocus);
    inject(DestroyRef).onDestroy(() => {
      window.removeEventListener('focus', onFocus);
      this.stopWaiting();
    });
  }

  async stop(): Promise<void> {
    const run = this.run;
    if (run && this.held.affects(run.root)) {
      this.stopWaiting();
      await this.cancel(run);
      await this.drained;
    }
  }

  refresh(): Promise<void> {
    this.java.rebuild();
    return this.recheck();
  }

  private follow(root: string | null, enabled: boolean): void {
    this.stopWaiting();
    if (this.run && (!enabled || this.run.root !== root)) {
      void this.cancel(this.run);
    }
    if (root === null) {
      return;
    }
    this.signatures.delete(root);
    if (enabled) {
      void this.recheck();
    }
  }

  private reinstalled(hasTypeScript: boolean): void {
    if (this.run && !hasTypeScript && this.run.typed) {
      void this.cancel(this.run);
    }
    void this.recheck();
  }

  private forget(isKept: (root: string) => boolean): void {
    if (this.run && !isKept(this.run.root)) {
      void this.cancel(this.run);
    }
    this.states.update((states) => new Map([...states].filter(([root]) => isKept(root))));
  }

  private cancel(run: Run): Promise<void> {
    run.cancelled = true;
    return cancelTypeCheck(run.id).catch(() => undefined);
  }

  private async onFocus(): Promise<void> {
    const root = this.root();
    if (root === null || this.enabled() !== true) {
      return;
    }
    const current = this.current();
    const unsure = current?.setup !== 'ready' || !!current.failure || current.missing.length > 0;
    if (unsure || !(await isGitRepository(root).catch(() => false))) {
      await this.recheck();
    }
  }

  private async observe(): Promise<void> {
    const root = this.root();
    if (root === null || this.enabled() !== true || this.observing || this.reading.has(root)) {
      return;
    }
    this.observing = true;
    try {
      const signature = await this.signatureFor(root);
      if (signature === null || root !== this.root() || this.reading.has(root)) {
        return;
      }
      const previous = this.remember(root, signature);
      if (previous !== undefined && previous !== signature) {
        this.stopWaiting();
        this.pause = setTimeout(() => void this.recheck(), CHANGES_PAUSE_MS);
      }
    } finally {
      this.observing = false;
    }
  }

  private async recheck(): Promise<void> {
    const root = this.root();
    if (root === null || this.enabled() !== true) {
      return;
    }
    this.stopWaiting();
    if (this.reading.has(root)) {
      this.readAgain.add(root);
      return;
    }
    this.reading.add(root);
    try {
      do {
        this.readAgain.delete(root);
        await this.changes.refresh();
        const signature = await this.signatureFor(root);
        if (signature !== null && root === this.root()) {
          this.remember(root, signature);
        }
      } while (this.readAgain.has(root));
    } finally {
      this.reading.delete(root);
    }
    if (root === this.root()) {
      this.wanted = true;
      await this.drain();
    }
  }

  private remember(root: string, signature: string): string | undefined {
    const previous = this.signatures.get(root);
    this.signatures.set(root, signature);
    if (previous !== undefined && previous !== signature) {
      void this.tellServers(root, JSON.parse(previous), JSON.parse(signature));
    }
    return previous;
  }

  private async tellServers(root: string, previous: Signature, current: Signature): Promise<void> {
    const { changes, gone } = diskChanges(previous, current);
    const stamps = gone.length ? await statFiles(gone).catch(() => []) : [];
    const all = [
      ...changes,
      ...gone.map((path, index) => ({
        path,
        kind: stamps[index]?.kind === 'missing' ? ('deleted' as const) : ('changed' as const),
      })),
    ];
    this.server.filesChanged(root, all);
    this.java.filesChanged(root, all);
  }

  private async signatureFor(root: string): Promise<string | null> {
    if (root !== this.root()) {
      return null;
    }
    const listed = await Promise.all(
      this.changes.changes().map(({ path, kind }) =>
        kind === 'new'
          ? listProjectFiles(path).then(
              (files) => files.map((file) => joinPath(path, file)),
              () => [path],
            )
          : Promise.resolve([path]),
      ),
    );
    const paths = listed.flat();
    const stamps = paths.length ? await statFiles(paths).catch(() => null) : [];
    return stamps && JSON.stringify(paths.map((path, index) => [path, stamps[index]]));
  }

  private stopWaiting(): void {
    if (this.pause !== null) {
      clearTimeout(this.pause);
      this.pause = null;
    }
  }

  private async drain(): Promise<void> {
    if (this.draining) {
      return;
    }
    this.draining = true;
    try {
      while (this.wanted) {
        this.wanted = false;
        const root = this.root();
        if (root !== null && this.enabled() === true) {
          this.drained = this.check(root);
          await this.drained;
        }
      }
    } finally {
      this.draining = false;
    }
  }

  private async check(root: string): Promise<void> {
    const run: Run = { root, id: ++this.lastId, cancelled: false, typed: false };
    this.run = run;
    this.checkingRoot.set(root);
    const change = this.documents.changes;
    const previous = this.states().get(root);
    try {
      await this.languages.loaded;
      if (run.cancelled) {
        return;
      }
      const installed = this.languages.usable();
      run.typed = installed.has('typescript');
      const typed = run.typed ? await this.checkTypes(run, previous) : NOTHING_TYPED;
      if (!typed) {
        return;
      }
      let { failure } = typed;
      let web: readonly CodeError[] = [];
      if (WEB_LANGUAGES.some((language) => installed.has(language))) {
        try {
          const result = await checkWebFiles(root, run.id);
          if (run.cancelled || result.status === 'cancelled') {
            return;
          }
          web = result.errors;
        } catch (error) {
          if (run.cancelled) {
            return;
          }
          failure ??= error;
          web = previous?.web ?? [];
        }
      }
      this.keep(root, { ...typed, web, failure });
      this.server.checked(change);
      this.java.checked(root);
    } catch (error) {
      if (!run.cancelled) {
        this.keep(root, {
          setup: previous?.setup ?? null,
          results: previous?.results ?? new Map(),
          missing: previous?.missing ?? [],
          angularMissing: previous?.angularMissing ?? [],
          web: previous?.web ?? [],
          failure: error,
        });
        this.server.checked(change);
        this.java.checked(root);
      }
    } finally {
      this.run = null;
      this.checkingRoot.set(null);
    }
  }

  private async checkTypes(run: Run, previous: CheckedProject | undefined): Promise<Typed | null> {
    const setup = await findTypeConfigs(run.root);
    if (run.cancelled) {
      return null;
    }
    if (setup.status !== 'ready') {
      const missing = setup.status === 'no-typescript' ? setup.missing : [];
      return { ...NOTHING_TYPED, setup: setup.status, missing };
    }
    const results = new Map<string, readonly CodeError[]>();
    let failure: unknown = null;
    for (const config of setup.configs) {
      try {
        const result = await checkTypeConfig(run.root, config, run.id);
        if (run.cancelled || result.status === 'cancelled') {
          return null;
        }
        results.set(config, result.errors);
      } catch (error) {
        if (run.cancelled) {
          return null;
        }
        failure ??= error;
        const before = previous?.results.get(config);
        if (before) {
          results.set(config, before);
        }
      }
    }
    const { missing, angularMissing } = setup;
    return { setup: 'ready', results, missing, angularMissing, failure };
  }

  private keep(root: string, checked: CheckedProject): void {
    this.states.update((states) => new Map(states).set(root, checked));
  }
}
