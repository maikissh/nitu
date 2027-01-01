import { DestroyRef, Injectable, computed, effect, inject, untracked } from '@angular/core';

import { buildErrorMarks, mergeErrors } from '../../../../data/files/language/type-errors';
import { ErrorSource, LanguageId } from '../../../../data/models';
import { isGitRepository } from '../../../../data/projects/folders/project-folders';
import { errorCheckFor } from '../../../../data/projects/list/error-check';
import { originalProject } from '../../../../data/projects/worktrees/original-project';
import { languageOfPath } from '../../../../data/settings/languages/languages';
import { ProjectsStore } from '../../../../data/store/projects-store';
import { SettingsStore } from '../../../../data/store/settings-store';
import { isSamePath } from '../../../../data/values/paths/file-paths';
import { ProjectChanges } from '../../../changes/logic/project-changes';
import { EditorDocuments } from '../../../editor/logic/documents/registry/editor-documents';
import { HeldFolders } from '../../../projects/logic/folders/held-folders';
import { LanguageInstalls } from '../../../settings/logic/language-installs';
import { JavaErrors } from '../java/java-errors';
import { ServerErrors } from '../servers/server-errors';
import { Delay } from '../timing/delay';
import { CheckRunner } from './check-runner';
import { DiskSignatures } from './disk-signatures';
import { CheckedProject } from './type-check';

export type { CheckedProject };
export const CHANGES_PAUSE_MS = 2500;

@Injectable({ providedIn: 'root' })
export class ProjectErrors {
  private readonly projectsStore = inject(ProjectsStore);
  private readonly settingsStore = inject(SettingsStore);
  private readonly changes = inject(ProjectChanges);
  private readonly documents = inject(EditorDocuments);
  private readonly server = inject(ServerErrors);
  private readonly languages = inject(LanguageInstalls);
  private readonly java = inject(JavaErrors);
  private readonly held = inject(HeldFolders);
  private readonly runner = inject(CheckRunner);
  private readonly disk = inject(DiskSignatures);
  private readonly reading = new Set<string>();
  private readonly readAgain = new Set<string>();
  private readonly pause = new Delay(CHANGES_PAUSE_MS);
  private observing = false;

  readonly root = computed(() => {
    const path = this.projectsStore.activeProject()?.path;
    return path === undefined || this.held.affects(path) ? null : path;
  });
  readonly enabled = computed(() =>
    errorCheckFor(this.projectsStore.activeOriginal(), this.settingsStore.askErrorCheck()),
  );
  readonly current = computed(() => {
    const root = this.root();
    return root !== null && this.enabled() === true ? (this.runner.states().get(root) ?? null) : null;
  });
  readonly checking = computed(
    () => this.enabled() === true && (this.current() === null || this.runner.checkingRoot() === this.root()),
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
      const projects = this.projectsStore.projects();
      const ask = this.settingsStore.askErrorCheck();
      untracked(() =>
        this.runner.forget((root) =>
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
      this.pause.stop();
    });
  }

  async stop(): Promise<void> {
    const run = this.runner.current;
    if (run && this.held.affects(run.root)) {
      this.pause.stop();
      await this.runner.cancel(run);
      await this.runner.finished;
    }
  }

  refresh(): Promise<void> {
    this.java.rebuild();
    return this.recheck();
  }

  private follow(root: string | null, enabled: boolean): void {
    this.pause.stop();
    const run = this.runner.current;
    if (run && (!enabled || run.root !== root)) {
      void this.runner.cancel(run);
    }
    if (root === null) {
      return;
    }
    this.disk.forget(root);
    if (enabled) {
      void this.recheck();
    }
  }

  private reinstalled(hasTypeScript: boolean): void {
    const run = this.runner.current;
    if (run && !hasTypeScript && run.typed) {
      void this.runner.cancel(run);
    }
    void this.recheck();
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
      const previous = this.disk.remember(root, signature);
      if (previous !== undefined && previous !== signature) {
        this.pause.stop();
        this.pause.start(() => void this.recheck());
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
    this.pause.stop();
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
          this.disk.remember(root, signature);
        }
      } while (this.readAgain.has(root));
    } finally {
      this.reading.delete(root);
    }
    if (root === this.root()) {
      await this.runner.request(() => (this.enabled() === true ? this.root() : null));
    }
  }

  private async signatureFor(root: string): Promise<string | null> {
    return root === this.root() ? this.disk.read() : null;
  }
}
