import { Injectable, effect, inject, signal, untracked } from '@angular/core';

import { removeJavaData } from '../../../../data/files/language/language-server';
import { CodeError } from '../../../../data/models';
import { errorCheckFor } from '../../../../data/projects/list/error-check';
import { originalProject } from '../../../../data/projects/worktrees/original-project';
import { ProjectsStore } from '../../../../data/store/projects-store';
import { SettingsStore } from '../../../../data/store/settings-store';
import { isSamePath } from '../../../../data/values/paths/file-paths';
import { LanguageInstalls } from '../../../settings/logic/language-installs';

@Injectable({ providedIn: 'root' })
export class JavaMemory {
  private readonly projectsStore = inject(ProjectsStore);
  private readonly settingsStore = inject(SettingsStore);
  private readonly languages = inject(LanguageInstalls);
  private readonly kept = signal<unknown>(null);
  private readonly last = new Map<string, readonly CodeError[]>();
  private known: readonly string[] = [];

  readonly failure = this.kept.asReadonly();

  constructor() {
    effect(() => {
      const projects = this.projectsStore.projects();
      const ask = this.settingsStore.askErrorCheck();
      const installed = this.languages.installed().has('java');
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
  }

  remember(root: string, errors: readonly CodeError[]): void {
    this.last.set(root, errors);
  }

  recall(root: string): readonly CodeError[] {
    return this.last.get(root) ?? [];
  }
}
