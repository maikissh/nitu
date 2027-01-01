import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';

import { DataStore } from '../../../../data/data-store';
import { DraftsStore } from '../../../../data/store/drafts-store';
import { ProjectsStore } from '../../../../data/store/projects-store';
import { folderExists, gitBranch } from '../../../../data/projects/folders/project-folders';
import { findProject } from '../../../../data/projects/list/projects';
import { readWorktrees } from '../../../../data/projects/worktrees/git-worktrees';
import { worktreesOf } from '../../../../data/projects/worktrees/worktrees';
import { isSamePath } from '../../../../data/values/paths/file-paths';
import {
  FolderState,
  WorktreeCard,
  WorktreeReading,
  buildWorktreeCards,
  findWorktree,
  goneWorktrees,
  looseWorktrees,
  matchingWorktree,
} from './worktree-cards';
import { HeldFolders } from '../folders/held-folders';

export interface FoundCard {
  project: string;
  path: string;
}

interface Running {
  again: boolean;
  done: Promise<void>;
}

const REFRESH_MS = 2000;

@Injectable({ providedIn: 'root' })
export class ProjectWorktrees {
  private readonly projectsStore = inject(ProjectsStore);
  private readonly store = inject(DataStore);
  private readonly draftsStore = inject(DraftsStore);
  private readonly held = inject(HeldFolders);
  private readonly readings = signal<ReadonlyMap<string, WorktreeReading>>(new Map());
  private readonly running = new Map<string, Running>();
  private readonly watched = computed(() =>
    JSON.stringify(this.projectsStore.projects().map(({ path, worktreeOf }) => [path, worktreeOf])),
  );

  readonly cards = computed<ReadonlyMap<string, readonly WorktreeCard[]>>(() => {
    const projects = this.projectsStore.projects();
    const readings = this.readings();
    return new Map(
      projects
        .filter((project) => project.worktreeOf === undefined)
        .map(({ path }) => [path, buildWorktreeCards(projects, path, readings.get(path) ?? null)]),
    );
  });

  constructor() {
    const timer = setInterval(() => this.tick(), REFRESH_MS);
    const onFocus = () => void this.refresh();
    window.addEventListener('focus', onFocus);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    });
    effect(() => {
      this.watched();
      untracked(() => void this.refresh());
    });
  }

  async refresh(): Promise<void> {
    await Promise.all(this.originals().map((path) => this.refreshProject(path)));
  }

  async findCard(folder: string): Promise<FoundCard | null> {
    const projects = untracked(this.projectsStore.projects);
    if (findProject(projects, folder)) {
      return null;
    }
    let inside: FoundCard | null = null;
    for (const project of this.originals()) {
      const known = projects.map(({ path }) => path).filter((path) => path !== project);
      const found = await readWorktrees(project, [...known, folder]).catch(() => []);
      const index = matchingWorktree(found, project, folder);
      if (index < 0) {
        continue;
      }
      const cards = await readWorktrees(project, known).catch(() => found);
      const { path } = cards[index] ?? found[index];
      if (isSamePath(path, folder)) {
        return { project, path };
      }
      inside ??= { project, path };
    }
    return inside;
  }

  private originals(): string[] {
    return untracked(this.projectsStore.projects)
      .filter((project) => project.worktreeOf === undefined)
      .map((project) => project.path);
  }

  private tick(): void {
    if (!document.hasFocus()) {
      return;
    }
    this.originals()
      .filter((path) => !this.running.has(path))
      .forEach((path) => void this.refreshProject(path));
  }

  private refreshProject(project: string): Promise<void> {
    const current = this.running.get(project);
    if (current) {
      current.again = true;
      return current.done;
    }
    const running: Running = { again: false, done: Promise.resolve() };
    this.running.set(project, running);
    running.done = this.readWhileAsked(project, running);
    return running.done;
  }

  private async readWhileAsked(project: string, running: Running): Promise<void> {
    try {
      do {
        running.again = false;
        await this.read(project);
      } while (running.again && this.originals().includes(project));
    } finally {
      this.running.delete(project);
    }
  }

  private async read(project: string): Promise<void> {
    const projects = untracked(this.projectsStore.projects);
    const opened = worktreesOf(projects, project).map(({ path }) => path);
    const known = projects.map(({ path }) => path).filter((path) => path !== project);
    const [exists, fresh] = await Promise.all([
      isFolderThere(project),
      readWorktrees(project, known).catch(() => null),
    ]);
    const worktrees = fresh ?? untracked(this.readings).get(project)?.worktrees ?? [];
    const folders = new Map<string, FolderState>(
      await Promise.all(
        [project, ...opened].map(async (path): Promise<[string, FolderState]> => {
          const there = path === project ? exists : await isFolderThere(path);
          const branch =
            there && !findWorktree(worktrees, path)
              ? await gitBranch(path).catch(() => null)
              : null;
          return [path, { exists: there, branch }];
        }),
      ),
    );
    if (!this.originals().includes(project)) {
      return;
    }
    const reading: WorktreeReading = { worktrees, folders };
    this.readings.update((readings) => new Map(readings).set(project, reading));
    if (fresh) {
      await this.joinLoose(project, reading);
      await this.removeGone(project, reading);
    }
  }

  private async joinLoose(project: string, { worktrees }: WorktreeReading): Promise<void> {
    for (const path of looseWorktrees(untracked(this.projectsStore.projects), project, worktrees)) {
      await this.projectsStore.joinWorktree(project, path);
    }
  }

  private async removeGone(project: string, reading: WorktreeReading): Promise<void> {
    if (untracked(this.store.loadProblem)?.kind === 'unreadableDrafts') {
      return;
    }
    for (const path of goneWorktrees(untracked(this.projectsStore.projects), project, reading)) {
      const stillOpen = findProject(untracked(this.projectsStore.projects), path);
      if (stillOpen && !this.held.isHeld(path) && !this.draftsStore.hasProjectDrafts(path)) {
        await this.projectsStore.removeProject(path);
      }
    }
  }
}

function isFolderThere(path: string): Promise<boolean> {
  return folderExists(path).catch(() => true);
}
