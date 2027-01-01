import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';

import { ProjectsStore } from '../../../data/store/projects-store';
import { countChanges, readChangeList, readGitChanges } from '../../../data/files/git/git-changes';
import { ChangeList, GitChange } from '../../../data/models';
import { EditorDocuments } from '../../editor/logic/documents/registry/editor-documents';
import { HeldFolders } from '../../projects/logic/folders/held-folders';
import { PanelView } from '../../projects/logic/navigation/panel-view';

export type ChangeListState = ChangeList | { status: 'failed'; error: unknown };

export interface ChangesFollower {
  isBusy(): boolean;
  refresh(): void;
}

interface Reading {
  again: boolean;
  done: Promise<void>;
}

const REFRESH_MS = 2000;

@Injectable({ providedIn: 'root' })
export class ProjectChanges {
  private readonly projectsStore = inject(ProjectsStore);
  private readonly documents = inject(EditorDocuments);
  private readonly panel = inject(PanelView);
  private readonly held = inject(HeldFolders);
  private readonly root = computed(() => {
    const path = this.projectsStore.activeProject()?.path;
    return path === undefined || this.held.isHeld(path) ? null : path;
  });
  private readonly marks = signal<{ root: string; changes: GitChange[] } | null>(null);
  private readonly listed = signal<{ root: string; list: ChangeListState } | null>(null);
  private readonly readCount = signal(0);
  private readonly followers = new Set<ChangesFollower>();
  private readonly readings = new Map<string, Reading>();

  readonly listOpen = computed(() => this.panel.view() === 'changes');
  readonly reads = this.readCount.asReadonly();
  readonly changes = computed(() => {
    const marks = this.marks();
    return marks && marks.root === this.root() ? marks.changes : [];
  });
  readonly list = computed(() => {
    const listed = this.listed();
    return listed && listed.root === this.root() ? listed.list : null;
  });
  readonly count = computed(() => {
    const list = this.list();
    if (this.listOpen() && list?.status === 'ok') {
      return list.changes.length;
    }
    return countChanges(this.changes(), this.root() ?? '');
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
      this.root();
      this.listOpen();
      this.documents.writes();
      untracked(() => void this.refresh());
    });
  }

  follow(follower: ChangesFollower): () => void {
    this.followers.add(follower);
    return () => this.followers.delete(follower);
  }

  refresh(): Promise<void> {
    const root = this.root();
    if (root === null) {
      return Promise.resolve();
    }
    const running = this.readings.get(root);
    if (running) {
      running.again = true;
      return running.done;
    }
    const reading: Reading = { again: false, done: Promise.resolve() };
    this.readings.set(root, reading);
    reading.done = this.readWhileAsked(root, reading);
    return reading.done;
  }

  private tick(): void {
    const project = this.projectsStore.activeProject()?.path;
    if (project !== undefined && this.held.isHeld(project)) {
      return;
    }
    const followers = [...this.followers];
    if (!document.hasFocus() || followers.some((follower) => follower.isBusy())) {
      return;
    }
    followers.forEach((follower) => follower.refresh());
    const root = this.root();
    if (root !== null && !this.readings.has(root)) {
      void this.refresh();
    }
  }

  private async readWhileAsked(root: string, reading: Reading): Promise<void> {
    try {
      do {
        reading.again = false;
        await this.read(root);
      } while (reading.again && root === this.root());
    } finally {
      this.readings.delete(root);
    }
  }

  private async read(root: string): Promise<void> {
    const [changes, list] = await Promise.all([
      readGitChanges(root).catch((): GitChange[] => []),
      untracked(this.listOpen)
        ? readChangeList(root).catch(
            (error): ChangeListState => ({ status: 'failed', error }),
          )
        : null,
    ]);
    if (root !== this.root()) {
      return;
    }
    this.marks.set({ root, changes });
    if (list) {
      this.listed.set({ root, list });
    }
    this.readCount.update((count) => count + 1);
  }
}
