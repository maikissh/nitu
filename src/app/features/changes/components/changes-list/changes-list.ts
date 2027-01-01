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

import { ProjectsStore } from '../../../../data/store/projects-store';
import { TabsStore } from '../../../../data/store/tabs-store';
import { activeDiff, activeFile } from '../../../../data/projects/workspace/tabs';
import { isSamePath } from '../../../../data/values/paths/file-paths';
import { Icon } from '../../../../shared/icon/icon';
import {
  anchoredScrollTop,
  scrollTopShowing,
  visibleIndexes,
} from '../../../../shared/list-window/list-window';
import { texts } from '../../../../texts/texts';
import { failureText } from '../../../../texts/failures';
import { fileIcon } from '../../../files/logic/file-icons';
import { DiffViews } from '../../logic/diff-views';
import { ProjectChanges } from '../../logic/project-changes';
import { changesListKeyTarget } from './changes-list-keys';
import { ChangeRow, buildChangeRows } from './changes-list-rows';

@Component({
  selector: 'nt-changes-list',
  imports: [Icon],
  templateUrl: './changes-list.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'l-flex l-flex--column l-flex--fill l-flex--gap-2' },
})
export class ChangesList {
  private readonly projectsStore = inject(ProjectsStore);
  private readonly tabsStore = inject(TabsStore);
  private readonly changes = inject(ProjectChanges);
  private readonly diffs = inject(DiffViews);
  private readonly list = viewChild.required<ElementRef<HTMLElement>>('list');
  private readonly root = computed(() => this.projectsStore.activeProject()?.path ?? null);
  private readonly scrollTop = signal(0);
  private readonly viewportSize = signal(0);
  private readonly rowSize = signal(0);
  private shownIds: string[] = [];

  protected readonly texts = texts;
  protected readonly iconOf = fileIcon;
  protected readonly rows = computed(() => {
    const list = this.changes.list();
    const root = this.root();
    return root !== null && list?.status === 'ok' ? buildChangeRows(root, list.changes) : [];
  });
  protected readonly message = computed(() => {
    const list = this.changes.list();
    switch (list?.status) {
      case undefined:
        return texts().common.loading;
      case 'ok':
        return list.changes.length ? null : texts().changes.none;
      case 'no-repository':
        return texts().changes.noRepository;
      case 'no-git':
        return texts().changes.noGit;
      case 'failed':
        return failureText(list.error);
    }
  });
  private readonly activeFile = computed(() => {
    const project = this.projectsStore.activeProject();
    return project ? (activeDiff(project)?.path ?? activeFile(project)) : null;
  });
  private readonly chosen = linkedSignal<string | null, string | null>({
    source: this.activeFile,
    computation: (file, previous) => {
      const listed = file !== null && untracked(this.rows).some((row) => isSamePath(row.path, file));
      return listed ? file : (previous?.value ?? null);
    },
  });
  protected readonly cursorIndex = linkedSignal<{ rows: ChangeRow[]; chosen: string | null }, number>({
    source: () => ({ rows: this.rows(), chosen: this.chosen() }),
    computation: ({ rows, chosen }, previous) => {
      const found = rows.findIndex((row) => row.path === chosen);
      return found >= 0 ? found : Math.max(Math.min(previous?.value ?? 0, rows.length - 1), 0);
    },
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

  constructor() {
    effect(() => {
      this.root();
      untracked(() => {
        this.chosen.set(null);
        this.cursorIndex.set(0);
        this.shownIds = [];
        this.list().nativeElement.scrollTop = 0;
        this.scrollTop.set(0);
      });
    });
    afterRenderEffect(() => {
      const ids = this.rows().map((row) => row.path);
      untracked(() => {
        if (!ids.length) {
          return;
        }
        const element = this.list().nativeElement;
        const top = anchoredScrollTop(this.shownIds, ids, this.rowSize(), element.scrollTop);
        this.shownIds = ids;
        if (top !== element.scrollTop) {
          element.scrollTop = top;
          this.scrollTop.set(element.scrollTop);
        }
      });
    });
    afterEveryRender(() => {
      const row = this.list().nativeElement.querySelector<HTMLElement>('.changes-list__row');
      if (row?.offsetHeight) {
        this.rowSize.set(row.offsetHeight);
      }
    });
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const observer = new ResizeObserver(() =>
        this.viewportSize.set(this.list().nativeElement.clientHeight),
      );
      observer.observe(this.list().nativeElement);
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }

  focus(): void {
    this.list().nativeElement.focus();
  }

  protected onScroll(): void {
    this.scrollTop.set(this.list().nativeElement.scrollTop);
  }

  protected onClick(index: number): void {
    this.choose(index, false);
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) {
      return;
    }
    const index = changesListKeyTarget(this.rows().length, this.cursorIndex(), event.key);
    if (index === null) {
      return;
    }
    event.preventDefault();
    if (event.key === 'Enter') {
      this.choose(index, true);
    } else {
      this.chosen.set(this.rows()[index].path);
    }
    this.reveal(index);
  }

  private choose(index: number, focusDiff: boolean): void {
    const project = this.root();
    const row = this.rows()[index];
    if (!row) {
      return;
    }
    this.chosen.set(row.path);
    if (project === null) {
      return;
    }
    if (focusDiff) {
      this.diffs.requestFocus(project, row.path);
    }
    void this.tabsStore.openDiffTab(project, row.path, row.previousPath);
  }

  private reveal(index: number): void {
    const element = this.list().nativeElement;
    element.scrollTop = scrollTopShowing(index, this.rowSize(), element.scrollTop, element.clientHeight);
    this.scrollTop.set(element.scrollTop);
  }
}
