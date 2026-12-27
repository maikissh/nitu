import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';

import { DataStore } from '../../../data/data-store';
import { statFiles } from '../../../data/files/text-files';
import {
  buildErrorMarks,
  cancelTypeCheck,
  checkTypeConfig,
  findTypeConfigs,
  mergeErrors,
} from '../../../data/files/type-errors';
import { CodeError, TypeSetup } from '../../../data/models';
import { isGitRepository } from '../../../data/projects/project-folders';
import { listProjectFiles } from '../../../data/search/project-search';
import { isSamePath, joinPath } from '../../../data/values/paths/file-paths';
import { ProjectChanges } from '../../changes/logic/project-changes';
import { EditorDocuments } from '../../editor/logic/editor-documents';
import { Signature, diskChanges } from './disk-changes';
import { ServerErrors } from './server-errors';

export const CHANGES_PAUSE_MS = 2500;

export interface CheckedProject {
  setup: TypeSetup['status'] | null;
  results: ReadonlyMap<string, readonly CodeError[]>;
  missing: readonly string[];
  failure: string | null;
}

interface Run {
  root: string;
  id: number;
  cancelled: boolean;
}

@Injectable({ providedIn: 'root' })
export class ProjectErrors {
  private readonly store = inject(DataStore);
  private readonly changes = inject(ProjectChanges);
  private readonly documents = inject(EditorDocuments);
  private readonly server = inject(ServerErrors);
  private readonly states = signal<ReadonlyMap<string, CheckedProject>>(new Map());
  private readonly signatures = new Map<string, string>();
  private readonly reading = new Set<string>();
  private readonly readAgain = new Set<string>();
  private run: Run | null = null;
  private wanted = false;
  private draining = false;
  private observing = false;
  private lastId = Date.now();
  private pause: ReturnType<typeof setTimeout> | null = null;

  readonly root = computed(() => this.store.activeProject()?.path ?? null);
  readonly enabled = computed(() => this.store.activeProject()?.checkErrors);
  readonly current = computed(() => {
    const root = this.root();
    return root !== null && this.enabled() === true ? (this.states().get(root) ?? null) : null;
  });
  private readonly checkingRoot = signal<string | null>(null);
  readonly checking = computed(
    () => this.enabled() === true && (this.current() === null || this.checkingRoot() === this.root()),
  );
  readonly serverFailure = this.server.failure;
  readonly files = computed(() => {
    const root = this.root();
    const current = this.current();
    return root === null || this.enabled() !== true
      ? []
      : mergeErrors(root, [...(current?.results.values() ?? [])], this.server.errors());
  });
  readonly count = computed(() =>
    this.files().reduce((total, file) => total + file.errors.length, 0),
  );
  readonly marks = computed(() => buildErrorMarks(this.root() ?? '', this.files()));

  constructor() {
    effect(() => {
      const root = this.root();
      const enabled = this.enabled();
      untracked(() => this.follow(root, enabled === true));
    });
    effect(() => {
      const projects = this.store.projects();
      untracked(() =>
        this.forget((root) =>
          projects.some((project) => project.checkErrors === true && isSamePath(project.path, root)),
        ),
      );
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

  refresh(): Promise<void> {
    return this.recheck();
  }

  private follow(root: string | null, enabled: boolean): void {
    this.stopWaiting();
    if (this.run && (!enabled || this.run.root !== root)) {
      this.cancel(this.run);
    }
    if (root === null) {
      return;
    }
    this.signatures.delete(root);
    if (enabled) {
      void this.recheck();
    }
  }

  private forget(isKept: (root: string) => boolean): void {
    if (this.run && !isKept(this.run.root)) {
      this.cancel(this.run);
    }
    this.states.update((states) => new Map([...states].filter(([root]) => isKept(root))));
  }

  private cancel(run: Run): void {
    run.cancelled = true;
    void cancelTypeCheck(run.id).catch(() => undefined);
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
    this.server.filesChanged(root, [
      ...changes,
      ...gone.map((path, index) => ({
        path,
        kind: stamps[index]?.kind === 'missing' ? ('deleted' as const) : ('changed' as const),
      })),
    ]);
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
          await this.check(root);
        }
      }
    } finally {
      this.draining = false;
    }
  }

  private async check(root: string): Promise<void> {
    const run: Run = { root, id: ++this.lastId, cancelled: false };
    this.run = run;
    this.checkingRoot.set(root);
    const change = this.documents.changes;
    const previous = this.states().get(root);
    try {
      const setup = await findTypeConfigs(root);
      if (run.cancelled) {
        return;
      }
      if (setup.status !== 'ready') {
        const missing = setup.status === 'no-typescript' ? setup.missing : [];
        this.keep(root, { setup: setup.status, results: new Map(), missing, failure: null });
        this.server.checked(change);
        return;
      }
      const results = new Map<string, readonly CodeError[]>();
      let failure: string | null = null;
      for (const config of setup.configs) {
        try {
          const result = await checkTypeConfig(root, config, run.id);
          if (run.cancelled || result.status === 'cancelled') {
            return;
          }
          results.set(config, result.errors);
        } catch (error) {
          if (run.cancelled) {
            return;
          }
          failure ??= String(error);
          const before = previous?.results.get(config);
          if (before) {
            results.set(config, before);
          }
        }
      }
      this.keep(root, { setup: 'ready', results, missing: setup.missing, failure });
      this.server.checked(change);
    } catch (error) {
      if (!run.cancelled) {
        this.keep(root, {
          setup: previous?.setup ?? null,
          results: previous?.results ?? new Map(),
          missing: previous?.missing ?? [],
          failure: String(error),
        });
        this.server.checked(change);
      }
    } finally {
      this.run = null;
      this.checkingRoot.set(null);
    }
  }

  private keep(root: string, checked: CheckedProject): void {
    this.states.update((states) => new Map(states).set(root, checked));
  }
}
