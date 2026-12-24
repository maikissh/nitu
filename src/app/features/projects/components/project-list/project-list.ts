import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';

import { DataStore } from '../../../../data/data-store';
import { folderExists, listFolder } from '../../../../data/projects/project-folders';
import { fileName } from '../../../../data/values/paths/file-paths';
import { Button } from '../../../../shared/button/button';
import { Dialog } from '../../../../shared/dialog/dialog';
import { Icon } from '../../../../shared/icon/icon';
import { SubfolderListing, buildProjectRows, buildSubfolders } from './project-list-rows';

@Component({
  selector: 'nt-project-list',
  imports: [Button, Dialog, Icon],
  templateUrl: './project-list.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(window:focus)': 'refresh()' },
})
export class ProjectList {
  private readonly store = inject(DataStore);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  private readonly listings = signal<ReadonlyMap<string, SubfolderListing>>(new Map());
  private readonly missingPaths = signal<ReadonlySet<string>>(new Set());
  private refreshCount = 0;

  private readonly watched = computed(() =>
    JSON.stringify(this.store.projects().map((project) => [project.path, project.expanded])),
  );

  protected readonly rows = computed(() =>
    buildProjectRows(
      this.store.projects(),
      this.store.activeProject()?.path ?? null,
      this.listings(),
      this.missingPaths(),
    ),
  );
  protected readonly saveFailed = signal(false);
  protected readonly projectToRemove = signal<string | null>(null);
  protected readonly projectToRemoveName = computed(() => {
    const path = this.projectToRemove();
    return path && fileName(path);
  });

  constructor() {
    effect(() => {
      this.watched();
      untracked(() => void this.refresh());
    });
  }

  protected async refresh(): Promise<void> {
    const refresh = ++this.refreshCount;
    const results = await Promise.all(
      this.store.projects().map(async ({ path, expanded }) => {
        const exists = await folderExists(path).catch(() => true);
        const listing = exists && expanded ? await this.read(path) : null;
        return { path, exists, listing };
      }),
    );
    if (refresh !== this.refreshCount) {
      return;
    }
    this.missingPaths.set(new Set(results.filter((result) => !result.exists).map((r) => r.path)));
    this.listings.set(
      new Map(results.flatMap(({ path, listing }) => (listing ? [[path, listing]] : []))),
    );
  }

  protected async toggle(path: string, expanded: boolean): Promise<void> {
    this.report(await this.store.setProjectExpanded(path, expanded));
  }

  protected async choose(path: string, folder: string | null): Promise<void> {
    this.report(await this.store.chooseProjectFolder(path, folder));
  }

  protected requestRemove(path: string): Promise<void> | void {
    if (!this.store.hasProjectDrafts(path)) {
      return this.remove(path);
    }
    this.projectToRemove.set(path);
  }

  protected async confirmRemove(): Promise<void> {
    const path = this.projectToRemove();
    this.closeRemove();
    if (path !== null) {
      await this.remove(path);
    }
  }

  protected closeRemove(): void {
    this.projectToRemove.set(null);
  }

  private async remove(path: string): Promise<void> {
    const index = this.rows().findIndex((row) => row.path === path);
    const removed = await this.store.removeProject(path);
    this.report(removed);
    if (removed) {
      void this.store.discardProjectDrafts(path);
      afterNextRender(() => this.focusProject(index), { injector: this.injector });
    }
  }

  private async read(path: string): Promise<SubfolderListing> {
    try {
      return { kind: 'loaded', folders: buildSubfolders(await listFolder(path)) };
    } catch (error) {
      return { kind: 'failed', reason: String(error) };
    }
  }

  private report(saved: boolean): void {
    this.saveFailed.set(!saved);
  }

  private focusProject(index: number): void {
    const names = this.element.querySelectorAll<HTMLElement>('.project-list__name');
    names[Math.min(index, names.length - 1)]?.focus();
  }
}
