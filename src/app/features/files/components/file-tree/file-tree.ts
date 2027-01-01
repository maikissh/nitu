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
  input,
  linkedSignal,
  signal,
  untracked,
  viewChild,
} from '@angular/core';

import { DraftsStore } from '../../../../data/store/drafts-store';
import { ProjectsStore } from '../../../../data/store/projects-store';
import { TabsStore } from '../../../../data/store/tabs-store';
import { activeFile } from '../../../../data/projects/workspace/tabs';
import { isAtOrInside } from '../../../../data/projects/folders/moved-paths';
import { listFolder } from '../../../../data/projects/folders/project-folders';
import { systemFor } from '../../../../data/values/system/system';
import {
  fileName,
  isPathInside,
  isSamePath,
  parentFolder,
  stemLength,
} from '../../../../data/values/paths/file-paths';
import { ProjectChanges } from '../../../changes/logic/project-changes';
import { FileMoving } from '../../logic/file-moving';
import { ProjectErrors } from '../../../errors/logic/project/project-errors';
import { Button } from '../../../../shared/button/button';
import { ContextMenu } from '../../../../shared/context-menu/context-menu';
import { Icon } from '../../../../shared/icon/icon';
import { treeIcon } from './rows/file-tree-icons';
import { EditorReveal } from '../../../editor/logic/view/panels/editor-reveal';
import { visibleIndexes } from '../../../../shared/list-window/list-window';
import { Entry, FileTreeDrag } from './drag/file-tree-drag';
import { FileTreeListings } from './rows/file-tree-listings';
import { TreeRow, buildTreeRows } from './rows/file-tree-rows';
import { buildTreeMenu } from './actions/file-tree-menu';
import { TreeCuts } from './actions/file-tree-cuts';
import { markTreeEntry } from './rows/file-tree-marks';
import { FileTreeViewport } from './rows/file-tree-viewport';
import { texts } from '../../../../texts/texts';

import { TreeFailure, treeFailureText } from './editing/file-tree-failure';
import { TreeHost } from './editing/file-tree-host';
import { TreeNaming } from './editing/file-tree-naming';
import { TreeOperations } from './editing/file-tree-operations';

import { blurOnBlankPress } from './pointer/file-tree-blank-press';
import { TreeKeyboard } from './editing/file-tree-keyboard';
import { treeMenuTarget } from './pointer/file-tree-menu-target';

@Component({
  selector: 'nt-file-tree',
  imports: [Button, ContextMenu, Icon],
  templateUrl: './file-tree.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'l-flex l-flex--column l-flex--fill', '(window:focus)': 'reread()' },
})
export class FileTree {
  protected readonly texts = texts;
  private readonly projectsStore = inject(ProjectsStore);
  private readonly draftsStore = inject(DraftsStore);
  private readonly tabsStore = inject(TabsStore);
  private readonly editorReveal = inject(EditorReveal);
  private readonly changes = inject(ProjectChanges);
  private readonly errors = inject(ProjectErrors);
  private readonly tree = viewChild.required<ElementRef<HTMLElement>>('tree');
  private readonly root = signal<string | null>(null);
  private readonly expanded = signal<ReadonlySet<string>>(new Set());
  private readonly activeFile = computed(() => {
    const project = this.projectsStore.activeProject();
    return project ? activeFile(project) : null;
  });
  private readonly cursor = linkedSignal<string | null, string | null>({
    source: this.activeFile,
    computation: () => null,
  });
  private readonly viewport = new FileTreeViewport(() => this.tree().nativeElement);
  private readonly listings = new FileTreeListings(listFolder, (path) => this.isViewed(path));
  private readonly draftField = viewChild<ElementRef<HTMLInputElement>>('draftField');
  private readonly ghost = viewChild<ElementRef<HTMLElement>>('ghost');
  private readonly moving = inject(FileMoving);
  private readonly system = systemFor(navigator.userAgent);
  private readonly cuts = new TreeCuts(() => this.root());
  private followed: object | null = this.moving.relocated();

  readonly shownInPanel = input(true);

  protected readonly menu = signal<{ x: number; y: number; folder: string; entry: Entry | null } | null>(null);
  protected readonly menuItems = computed(() => buildTreeMenu(this.menu()?.entry, !!this.cuts.current()));
  protected readonly drag = new FileTreeDrag({
    tree: () => this.tree().nativeElement,
    root: () => this.root(),
    rows: () => this.rows(),
    rowSize: () => this.viewport.rowSize(),
    expand: (folder) => this.setExpanded(folder, true),
    drop: (source, folder) => void this.operations.moveTo(source, folder),
  });
  protected readonly dropTarget = computed(() => this.drag.current()?.folder ?? null);
  protected readonly dropsInRoot = computed(() => {
    const folder = this.dropTarget();
    return folder !== null && folder === this.root();
  });
  private readonly failure = signal<TreeFailure | null>(null);
  private readonly host: TreeHost = {
    root: () => this.root(),
    fail: (failure) => this.failure.set(failure),
    show: (path) => this.show(path),
    unfold: (path) => this.unfold(path),
    open: (path) => this.open(path),
    refresh: () => this.refresh(),
    follow: () => this.follow(),
    focus: () => this.tree().nativeElement.focus(),
  };
  private readonly naming = new TreeNaming(this.moving, this.host);
  private readonly operations = new TreeOperations(
    { projects: this.projectsStore, drafts: this.draftsStore, tabs: this.tabsStore },
    this.moving,
    this.cuts,
    this.host,
  );
  private readonly keyboard = new TreeKeyboard(this.cuts, this.system, {
    rows: () => this.rows(),
    cursorIndex: () => this.cursorIndex(),
    root: () => this.root(),
    fail: (failure) => this.failure.set(failure),
    rename: (entry) => this.renaming.set(entry),
    moveCursor: (id) => this.cursor.set(id),
    paste: (folder) => this.operations.paste(folder),
    choose: (path) => this.choose(path),
    setExpanded: (path, expanded) => this.setExpanded(path, expanded),
    reveal: (index) => this.viewport.reveal(index),
  });
  protected readonly draft = this.naming.draft;
  protected readonly renaming = this.naming.renaming;
  protected readonly errorMessage = computed(() => treeFailureText(this.failure()));
  private refreshing = false;
  protected readonly rows = computed(() => {
    const root = this.root();
    return root === null ? [] : buildTreeRows(root, this.listings.byPath(), this.expanded(), this.draft());
  });
  protected readonly chosen = computed(() => {
    const file = this.activeFile();
    const row = file && this.rows().find((item) => item.kind === 'file' && isSamePath(item.id, file));
    return row ? row.id : null;
  });
  protected readonly cursorIndex = computed(() => {
    const rows = this.rows();
    const at = (id: string | null) => rows.findIndex((row) => row.id === id);
    const drafted = rows.findIndex((row) => row.kind === 'draft');
    if (drafted >= 0) {
      return drafted;
    }
    const renamed = at(this.renaming()?.path ?? null);
    if (renamed >= 0) {
      return renamed;
    }
    const index = at(this.cursor());
    return index >= 0 ? index : Math.max(at(this.chosen()), 0);
  });
  protected readonly shown = computed(() => {
    const rows = this.rows();
    return visibleIndexes(
      rows.length,
      this.viewport.rowSize(),
      this.viewport.scrollTop(),
      this.viewport.size(),
      this.cursorIndex(),
    ).map((index) => {
      const row = rows[index];
      const entry = row.kind === 'message' || row.kind === 'draft' ? null : row;
      return { index, row, ...markTreeEntry(entry, this.changes.changes(), this.errors.marks()) };
    });
  });
  protected readonly label = computed(() => {
    const root = this.root();
    return root === null ? texts().projects.panels.files : texts().files.treeOf(fileName(root));
  });

  constructor() {
    const unfollow = this.changes.follow({
      isBusy: () =>
        !!(this.draft() || this.renaming() || this.menu() || this.drag.current() || this.moving.moving()),
      refresh: () => void this.rereadWhileInUse(),
    });
    inject(DestroyRef).onDestroy(() => {
      unfollow();
      this.drag.cancel();
    });
    effect(() => {
      this.moving.relocated();
      untracked(() => this.follow());
    });
    effect(() => this.ghost()?.nativeElement.showPopover?.());
    const target = computed(() => this.projectsStore.activeProject()?.path);
    effect(() => {
      target();
      this.shownInPanel();
      untracked(() => void this.reread());
    });
    effect(() => {
      const field = this.draftField()?.nativeElement;
      const renamed = untracked(this.renaming);
      if (field) {
        field.focus();
        if (renamed) {
          field.setSelectionRange(0, renamed.isFolder ? renamed.name.length : stemLength(renamed.name));
        }
      }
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
      untracked(() => this.viewport.keepAnchor(ids));
    });
    afterEveryRender(() => {
      this.viewport.measureRow();
    });

    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const disconnect = this.viewport.observe();
      destroyRef.onDestroy(disconnect);
    });
  }

  protected dismissFailure(): void {
    this.failure.set(null);
  }

  protected openMenu(event: MouseEvent): void {
    if (event.target instanceof HTMLInputElement) {
      return;
    }
    event.preventDefault();
    const element = (event.target as HTMLElement).closest<HTMLElement>('.file-tree__row');
    const row = element ? this.shown().find(({ index }) => element.id === `file-tree-row-${index}`)?.row : null;
    const root = this.root();
    if (root === null) {
      return;
    }
    const target = treeMenuTarget(root, row);
    if (row && target.entry) {
      this.cursor.set(row.id);
    }
    this.menu.set({ x: event.clientX, y: event.clientY, ...target });
  }

  protected async act(action: string): Promise<void> {
    const menu = this.menu();
    this.menu.set(null);
    this.failure.set(null);
    if (!menu) {
      return;
    }
    const { entry, folder } = menu;
    if (action === 'new-file' || action === 'new-folder') {
      this.startDraft(folder, entry, action === 'new-folder');
    } else if (action === 'paste') {
      await this.operations.paste(folder);
    } else if (entry && action === 'cut') {
      this.cuts.set(entry);
    } else if (entry && action === 'rename') {
      this.renaming.set(entry);
    } else if (entry && action === 'delete') {
      if (this.operations.canChange(entry)) {
        await this.operations.delete(entry);
      }
    } else if (entry) {
      await this.operations.run(action, entry);
    }
  }

  protected acceptName(event: Event, field: HTMLInputElement): Promise<void> {
    return this.naming.acceptName(event, field);
  }

  protected cancelName(event: Event): void {
    this.naming.cancelName(event);
  }

  protected leaveName(field: HTMLInputElement): Promise<void> {
    return this.naming.leaveName(field);
  }

  private follow(): void {
    const relocation = this.moving.relocated();
    if (!relocation || relocation === this.followed) {
      return;
    }
    this.followed = relocation;
    const { project, from, to } = relocation;
    this.cuts.relocate(project, from, to);
    if (project !== this.root()) {
      return;
    }
    this.listings.keep((path) => !isAtOrInside(path, from));
    this.expanded.set(new Set(this.projectsStore.activeProject()?.expanded ?? []));
    this.cursor.set(to);
    void this.refresh();
  }

  private startDraft(folder: string, entry: Entry | null, isFolder: boolean): void {
    if (folder !== this.root()) {
      this.setExpanded(folder, true);
    }
    const place = !entry ? 'end' : entry.isFolder ? 'start' : { after: entry.path };
    this.draft.set({ folder, isFolder, place });
  }

  private async open(path: string): Promise<void> {
    const project = this.projectsStore.activeProject()?.path;
    if (project && (await this.tabsStore.openTab(project, path))) {
      this.editorReveal.request({ project, path, position: null });
    }
  }

  private async show(path: string): Promise<void> {
    await this.unfold(path);
    this.cursor.set(path);
  }

  private async unfold(path: string): Promise<void> {
    const root = this.root();
    for (let folder = parentFolder(path); root !== null && isPathInside(folder, root); folder = parentFolder(folder)) {
      this.setExpanded(folder, true);
    }
    await this.refresh();
  }

  async refresh(): Promise<void> {
    await Promise.all([this.changes.refresh(), this.reread()]);
  }

  protected async reread(): Promise<void> {
    const root = this.projectsStore.activeProject()?.path ?? null;
    if (root !== this.root()) {
      this.showRoot(root);
    }
    if (root === null || !this.shownInPanel()) {
      return;
    }
    const open = this.rows().filter((row) => row.expanded);
    await Promise.all([root, ...open.map((row) => row.id)].map((path) => this.listings.load(path)));
  }

  private async rereadWhileInUse(): Promise<void> {
    if (this.refreshing) {
      return;
    }
    this.refreshing = true;
    try {
      await this.reread();
    } finally {
      this.refreshing = false;
    }
  }

  protected onScroll(): void {
    this.viewport.onScroll();
  }

  focus(): void {
    this.tree().nativeElement.focus();
  }

  protected isCut(row: TreeRow): boolean {
    const cut = this.cuts.current();
    return !!cut && row.kind !== 'message' && row.kind !== 'draft' && isAtOrInside(row.id, cut.path);
  }

  protected isInDropFolder(row: TreeRow): boolean {
    const folder = this.dropTarget();
    return folder !== null && !this.dropsInRoot() && isPathInside(row.id, folder);
  }

  protected press(event: PointerEvent, row: TreeRow): void {
    if (row.kind === 'file' || row.kind === 'folder') {
      this.drag.press(event, { path: row.id, name: row.name, isFolder: row.kind === 'folder' });
    }
  }

  protected onKeydown(event: KeyboardEvent): void {
    this.keyboard.onKeydown(event);
  }

  protected readonly iconOf = treeIcon;

  protected onClick(row: TreeRow): void {
    if (this.drag.consumeClick()) {
      return;
    }
    this.cursor.set(row.id);
    if (row.kind === 'file') {
      this.choose(row.id);
    } else if (row.kind === 'folder') {
      this.setExpanded(row.id, !row.expanded);
    }
  }

  protected onBlankMouseDown(event: MouseEvent): void {
    blurOnBlankPress(event, this.tree().nativeElement);
  }

  protected onMouseDown(event: MouseEvent): void {
    if (event.button === 1) {
      event.preventDefault();
    }
  }

  protected onAuxClick(event: MouseEvent, row: TreeRow): void {
    const project = this.projectsStore.activeProject()?.path;
    if (event.button === 1 && row.kind === 'file' && project) {
      event.preventDefault();
      void this.tabsStore.openTabBehind(project, row.id);
    }
  }

  private showRoot(root: string | null): void {
    this.drag.cancel();
    this.root.set(root);
    const project = this.projectsStore.activeProject();
    this.expanded.set(new Set(project?.expanded ?? []));
    this.draft.set(null);
    this.renaming.set(null);
    this.cursor.set(null);
    this.listings.keep((path) => root !== null && (path === root || isPathInside(path, root)));
    this.viewport.reset();
  }

  private isViewed(path: string): boolean {
    return path === this.root() || this.rows().some((row) => row.id === path && row.expanded);
  }

  private choose(path: string): void {
    const project = this.projectsStore.activeProject();
    if (project) {
      void this.tabsStore.openTab(project.path, path);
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
    const root = this.root();
    if (root !== null) {
      void this.projectsStore.setExpandedFolders(root, [...this.expanded()]);
    }
    if (expanded) {
      void this.listings.load(path);
    }
  }
}
