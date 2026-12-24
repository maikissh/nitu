import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterEveryRender,
  afterNextRender,
  afterRenderEffect,
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
  untracked,
  viewChild,
} from '@angular/core';

import { DataStore } from '../../../../data/data-store';
import { folderExists, listFolder } from '../../../../data/projects/project-folders';
import { fileName, isPathInside, isSamePath } from '../../../../data/values/paths/file-paths';
import { Icon } from '../../../../shared/icon/icon';
import {
  anchoredScrollTop,
  scrollTopShowing,
  visibleIndexes,
} from '../../../../shared/list-window/list-window';
import { treeKeyAction } from './file-tree-keys';
import { FileTreeListings } from './file-tree-listings';
import { TreeRow, buildTreeRows } from './file-tree-rows';

@Component({
  selector: 'nt-file-tree',
  imports: [Icon],
  templateUrl: './file-tree.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'l-flex l-flex--column l-flex--fill', '(window:focus)': 'refresh()' },
})
export class FileTree {
  private readonly store = inject(DataStore);
  private readonly tree = viewChild.required<ElementRef<HTMLElement>>('tree');
  private readonly root = signal<string | null>(null);
  private readonly expanded = signal<ReadonlySet<string>>(new Set());
  private readonly activeFile = computed(() => this.store.activeProject()?.activeTab ?? null);
  private readonly cursor = linkedSignal<string | null, string | null>({
    source: this.activeFile,
    computation: () => null,
  });
  private readonly scrollTop = signal(0);
  private readonly viewportSize = signal(0);
  private readonly rowSize = signal(0);
  private readonly listings = new FileTreeListings(listFolder, (path) => this.isViewed(path));
  private refreshCount = 0;
  private shownIds: string[] = [];

  protected readonly rows = computed(() => {
    const root = this.root();
    return root === null ? [] : buildTreeRows(root, this.listings.byPath(), this.expanded());
  });
  protected readonly chosen = computed(() => {
    const file = this.activeFile();
    const row = file && this.rows().find((item) => item.kind === 'file' && isSamePath(item.id, file));
    return row ? row.id : null;
  });
  protected readonly cursorIndex = computed(() => {
    const rows = this.rows();
    const at = (id: string | null) => rows.findIndex((row) => row.id === id);
    const index = at(this.cursor());
    return index >= 0 ? index : Math.max(at(this.chosen()), 0);
  });
  protected readonly shown = computed(() => {
    const rows = this.rows();
    return visibleIndexes(
      rows.length,
      this.rowSize(),
      this.scrollTop(),
      this.viewportSize(),
      this.cursorIndex(),
    ).map((index) => ({ index, row: rows[index] }));
  });
  protected readonly label = computed(() => {
    const root = this.root();
    return root === null ? 'Archivos' : `Archivos de ${fileName(root)}`;
  });

  constructor() {
    const target = computed(() => {
      const project = this.store.activeProject();
      return JSON.stringify([project?.path, project?.folder]);
    });
    effect(() => {
      target();
      untracked(() => void this.refresh());
    });
    effect(() => {
      const root = this.root();
      const open = this.rows().filter((row) => row.expanded);
      untracked(() => {
        const listed = this.listings.byPath();
        for (const path of [root, ...open.map((row) => row.id)]) {
          if (path !== null && !listed.has(path) && !this.listings.isLoading(path)) {
            void this.listings.load(path);
          }
        }
      });
    });
    afterRenderEffect(() => {
      const ids = this.rows().map((row) => row.id);
      untracked(() => {
        const element = this.tree().nativeElement;
        const top = anchoredScrollTop(this.shownIds, ids, this.rowSize(), element.scrollTop);
        this.shownIds = ids;
        if (top !== element.scrollTop) {
          element.scrollTop = top;
          this.scrollTop.set(element.scrollTop);
        }
      });
    });
    afterEveryRender(() => {
      const row = this.tree().nativeElement.querySelector<HTMLElement>('.file-tree__row');
      if (row?.offsetHeight) {
        this.rowSize.set(row.offsetHeight);
      }
    });

    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const observer = new ResizeObserver(() =>
        this.viewportSize.set(this.tree().nativeElement.clientHeight),
      );
      observer.observe(this.tree().nativeElement);
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }

  protected async refresh(): Promise<void> {
    const refresh = ++this.refreshCount;
    const project = this.store.activeProject();
    const folder = project?.folder ?? null;
    const usesFolder = folder !== null && (await folderExists(folder).catch(() => true));
    if (refresh !== this.refreshCount) {
      return;
    }
    const root = usesFolder ? folder : (project?.path ?? null);
    if (root !== this.root()) {
      this.showRoot(root);
    }
    if (root === null) {
      return;
    }
    const open = this.rows().filter((row) => row.expanded);
    await Promise.all([root, ...open.map((row) => row.id)].map((path) => this.listings.load(path)));
  }

  protected onScroll(): void {
    this.scrollTop.set(this.tree().nativeElement.scrollTop);
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) {
      return;
    }
    const action = treeKeyAction(this.rows(), this.cursorIndex(), event.key);
    if (!action) {
      return;
    }
    event.preventDefault();
    const row = this.rows()[action.index];
    this.cursor.set(row.id);
    if (action.kind === 'open') {
      this.choose(row.id);
    } else if (action.kind !== 'move') {
      this.setExpanded(row.id, action.kind === 'expand');
    }
    this.reveal(action.index);
  }

  protected onClick(row: TreeRow): void {
    this.cursor.set(row.id);
    if (row.kind === 'file') {
      this.choose(row.id);
    } else if (row.kind === 'folder') {
      this.setExpanded(row.id, !row.expanded);
    }
  }

  private showRoot(root: string | null): void {
    this.root.set(root);
    this.cursor.set(null);
    this.shownIds = [];
    this.listings.keep((path) => root !== null && (path === root || isPathInside(path, root)));
    this.tree().nativeElement.scrollTop = 0;
    this.scrollTop.set(0);
  }

  private isViewed(path: string): boolean {
    return path === this.root() || this.rows().some((row) => row.id === path && row.expanded);
  }

  private choose(path: string): void {
    const project = this.store.activeProject();
    if (project) {
      void this.store.openTab(project.path, path);
    }
  }

  private setExpanded(path: string, expanded: boolean): void {
    this.expanded.update((paths) => {
      const next = new Set(paths);
      if (expanded) {
        next.add(path);
      } else {
        next.delete(path);
      }
      return next;
    });
    if (expanded) {
      void this.listings.load(path);
    }
  }

  private reveal(index: number): void {
    const element = this.tree().nativeElement;
    element.scrollTop = scrollTopShowing(
      index,
      this.rowSize(),
      element.scrollTop,
      element.clientHeight,
    );
    this.scrollTop.set(element.scrollTop);
  }
}
