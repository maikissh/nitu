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

import { DataStore } from '../../../../data/data-store';
import { activeFile, fileTabs } from '../../../../data/projects/tabs';
import {
  duplicateEntry,
  openContainingFolder,
  trashEntry,
} from '../../../../data/files/file-actions';
import { createEntry } from '../../../../data/files/new-entry';
import { changeFor } from '../../../../data/files/git-changes';
import {
  errorCountAt,
  hasErrorsInside,
  hasOnlyWarnings,
  hasWarningsInside,
} from '../../../../data/files/type-errors';
import { isAtOrInside, movedPath } from '../../../../data/projects/moved-paths';
import { listFolder } from '../../../../data/projects/project-folders';
import { fileName, isPathInside, isSamePath, parentFolder, stemLength } from '../../../../data/values/paths/file-paths';
import { ProjectChanges } from '../../../changes/logic/project-changes';
import { FileMoving } from '../../logic/file-moving';
import { ProjectErrors } from '../../../errors/logic/project-errors';
import { ContextMenu, MenuItem } from '../../../../shared/context-menu/context-menu';
import { Icon } from '../../../../shared/icon/icon';
import { treeIcon } from './file-tree-icons';
import { EditorReveal } from '../../../editor/logic/editor-reveal';
import {
  anchoredScrollTop,
  scrollTopShowing,
  visibleIndexes,
} from '../../../../shared/list-window/list-window';
import { Entry, FileTreeDrag } from './file-tree-drag';
import { folderFor } from './file-tree-drop';
import { treeClipboardAction, treeKeyAction } from './file-tree-keys';
import { FileTreeListings } from './file-tree-listings';
import { TreeDraft, TreeRow, buildTreeRows } from './file-tree-rows';

const CREATE_ITEMS: readonly MenuItem[] = [
  { id: 'new-file', label: 'Nuevo archivo', icon: 'file-plus' },
  { id: 'new-folder', label: 'Nueva carpeta', icon: 'folder-plus' },
];

const ENTRY_ITEMS: readonly MenuItem[] = [
  { id: 'copy-path', label: 'Copiar ruta', icon: 'copy', separated: true },
  { id: 'copy-relative', label: 'Copiar ruta relativa', icon: 'copy' },
  { id: 'duplicate', label: 'Duplicar', icon: 'duplicate' },
  { id: 'reveal', label: 'Abrir carpeta contenedora', icon: 'external-link' },
  { id: 'rename', label: 'Renombrar', icon: 'pencil', shortcut: 'F2', separated: true },
  { id: 'delete', label: 'Eliminar', icon: 'trash', danger: true },
];

const OPEN_ITEM: MenuItem = { id: 'open', label: 'Abrir', icon: 'file', separated: true };
const CUT_ITEM: MenuItem = { id: 'cut', label: 'Cortar', icon: 'cut', shortcut: 'Ctrl+X', separated: true };
const PASTE_ITEM: MenuItem = { id: 'paste', label: 'Pegar', icon: 'paste', shortcut: 'Ctrl+V' };

@Component({
  selector: 'nt-file-tree',
  imports: [ContextMenu, Icon],
  templateUrl: './file-tree.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'l-flex l-flex--column l-flex--fill', '(window:focus)': 'reread()' },
})
export class FileTree {
  private readonly store = inject(DataStore);
  private readonly editorReveal = inject(EditorReveal);
  private readonly changes = inject(ProjectChanges);
  private readonly errors = inject(ProjectErrors);
  private readonly tree = viewChild.required<ElementRef<HTMLElement>>('tree');
  private readonly root = signal<string | null>(null);
  private readonly expanded = signal<ReadonlySet<string>>(new Set());
  private readonly activeFile = computed(() => {
    const project = this.store.activeProject();
    return project ? activeFile(project) : null;
  });
  private readonly cursor = linkedSignal<string | null, string | null>({
    source: this.activeFile,
    computation: () => null,
  });
  private readonly scrollTop = signal(0);
  private readonly viewportSize = signal(0);
  private readonly rowSize = signal(0);
  private readonly listings = new FileTreeListings(listFolder, (path) => this.isViewed(path));
  private readonly draftField = viewChild<ElementRef<HTMLInputElement>>('draftField');
  private readonly ghost = viewChild<ElementRef<HTMLElement>>('ghost');
  private readonly moving = inject(FileMoving);
  private readonly cuts = signal<ReadonlyMap<string, Entry>>(new Map());
  private followed: object | null = this.moving.relocated();
  private shownIds: string[] = [];

  readonly shownInPanel = input(true);

  protected readonly menu = signal<{ x: number; y: number; folder: string; entry: Entry | null } | null>(null);
  protected readonly menuItems = computed(() => {
    const entry = this.menu()?.entry;
    const paste = { ...PASTE_ITEM, disabled: !this.cut() };
    if (!entry) {
      return [...CREATE_ITEMS, { ...paste, separated: true }];
    }
    const open = entry.isFolder ? [] : [OPEN_ITEM];
    return [...CREATE_ITEMS, ...open, CUT_ITEM, paste, ...ENTRY_ITEMS];
  });
  private readonly cut = computed(() => {
    const root = this.root();
    return root === null ? null : (this.cuts().get(root) ?? null);
  });
  protected readonly drag = new FileTreeDrag({
    tree: () => this.tree().nativeElement,
    root: () => this.root(),
    rows: () => this.rows(),
    rowSize: () => this.rowSize(),
    expand: (folder) => this.setExpanded(folder, true),
    drop: (source, folder) => void this.moveTo(source, folder),
  });
  protected readonly dropTarget = computed(() => this.drag.current()?.folder ?? null);
  protected readonly dropsInRoot = computed(() => {
    const folder = this.dropTarget();
    return folder !== null && folder === this.root();
  });
  protected readonly draft = signal<TreeDraft | null>(null);
  protected readonly renaming = signal<Entry | null>(null);
  protected readonly failure = signal<string | null>(null);
  private working = false;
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
      this.rowSize(),
      this.scrollTop(),
      this.viewportSize(),
      this.cursorIndex(),
    ).map((index) => {
      const row = rows[index];
      const entry = row.kind === 'message' || row.kind === 'draft' ? null : row;
      const change = entry && changeFor(this.changes.changes(), entry.id);
      const errorCount = entry?.kind === 'file' ? errorCountAt(this.errors.marks(), entry.id) : 0;
      const failing =
        errorCount > 0 || (entry?.kind === 'folder' && hasErrorsInside(this.errors.marks(), entry.id));
      const warned =
        !failing &&
        ((entry?.kind === 'file' && hasOnlyWarnings(this.errors.marks(), entry.id)) ||
          (entry?.kind === 'folder' && hasWarningsInside(this.errors.marks(), entry.id)));
      return { index, row, change, errorCount, failing, warned };
    });
  });
  protected readonly label = computed(() => {
    const root = this.root();
    return root === null ? 'Archivos' : `Archivos de ${fileName(root)}`;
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
    const target = computed(() => this.store.activeProject()?.path);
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
    let folder = root;
    let entry: Entry | null = null;
    if (row && (row.kind === 'file' || row.kind === 'folder')) {
      this.cursor.set(row.id);
      folder = row.kind === 'folder' ? row.id : parentFolder(row.id);
      entry = { path: row.id, name: row.name, isFolder: row.kind === 'folder' };
    }
    this.menu.set({ x: event.clientX, y: event.clientY, folder, entry });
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
      await this.paste(folder);
    } else if (entry && action === 'cut') {
      this.setCut(entry);
    } else if (entry && action === 'rename') {
      this.renaming.set(entry);
    } else if (entry && action === 'delete') {
      if (this.canChange(entry)) {
        await this.delete(entry);
      }
    } else if (entry) {
      await this.run(action, entry);
    }
  }

  protected async acceptName(event: Event, field: HTMLInputElement): Promise<void> {
    event.preventDefault();
    const draft = this.draft();
    const renamed = this.renaming();
    if (this.working || !field.value.trim()) {
      return;
    }
    if (renamed?.name === field.value) {
      this.cancelName(event);
      return;
    }
    this.working = true;
    this.failure.set(null);
    try {
      if (draft) {
        await this.create(draft, field.value);
      } else if (renamed) {
        await this.rename(renamed, field.value);
      }
    } catch (error) {
      this.failure.set(String(error));
    } finally {
      this.working = false;
    }
  }

  protected cancelName(event: Event): void {
    event.preventDefault();
    this.endNaming();
    this.tree().nativeElement.focus();
  }

  protected leaveName(field: HTMLInputElement): void {
    if (document.activeElement !== field && !this.working) {
      this.endNaming();
    }
  }

  private endNaming(): void {
    this.draft.set(null);
    this.renaming.set(null);
    this.failure.set(null);
  }

  private async create({ folder, isFolder }: TreeDraft, name: string): Promise<void> {
    const path = await createEntry(folder, name, isFolder);
    this.draft.set(null);
    await this.show(path);
    if (isFolder) {
      this.tree().nativeElement.focus();
    } else {
      await this.open(path);
    }
  }

  private canChange(entry: Entry): boolean {
    const unsaved = this.hasUnsaved(entry.path);
    if (unsaved) {
      this.failure.set('Hay cambios sin guardar: guárdalos o ciérralos antes.');
    }
    return !unsaved;
  }

  private async rename(entry: Entry, name: string): Promise<void> {
    const project = this.root();
    if (project === null) {
      return;
    }
    const path = await this.moving.rename(project, entry.path, name);
    this.renaming.set(null);
    this.follow();
    await this.show(path);
    this.tree().nativeElement.focus();
  }

  private async paste(folder: string): Promise<void> {
    const cut = this.cut();
    if (!cut) {
      return;
    }
    if (isSamePath(folder, parentFolder(cut.path))) {
      this.setCut(null);
    } else if (await this.moveTo(cut, folder)) {
      this.setCut(null);
    }
  }

  private async moveTo(source: Entry, folder: string): Promise<boolean> {
    const project = this.root();
    if (project === null) {
      return false;
    }
    this.failure.set(null);
    const moved = await this.moving.move(project, source.path, folder);
    if (moved === null) {
      return false;
    }
    this.follow();
    await this.show(moved);
    return true;
  }

  private follow(): void {
    const relocation = this.moving.relocated();
    if (!relocation || relocation === this.followed) {
      return;
    }
    this.followed = relocation;
    const { project, from, to } = relocation;
    this.cuts.update((cuts) => {
      const cut = cuts.get(project);
      const path = cut && movedPath(cut.path, from, to);
      return cut && path ? new Map(cuts).set(project, { ...cut, path }) : cuts;
    });
    if (project !== this.root()) {
      return;
    }
    this.listings.keep((path) => !isAtOrInside(path, from));
    this.expanded.set(new Set(this.store.activeProject()?.expanded ?? []));
    this.cursor.set(to);
    void this.refresh();
  }

  private setCut(entry: Entry | null): void {
    const root = this.root();
    if (root === null) {
      return;
    }
    this.cuts.update((cuts) => {
      const next = new Map(cuts);
      if (entry) {
        next.set(root, entry);
      } else {
        next.delete(root);
      }
      return next;
    });
  }

  private async delete(entry: Entry): Promise<void> {
    try {
      await trashEntry(entry.path);
      const cut = this.cut();
      if (cut && isAtOrInside(cut.path, entry.path)) {
        this.setCut(null);
      }
      await this.closeTabs(entry.path);
    } catch (error) {
      this.failure.set(String(error));
    }
    await this.refresh();
  }

  private startDraft(folder: string, entry: Entry | null, isFolder: boolean): void {
    if (folder !== this.root()) {
      this.setExpanded(folder, true);
    }
    const place = !entry ? 'end' : entry.isFolder ? 'start' : { after: entry.path };
    this.draft.set({ folder, isFolder, place });
  }

  private async run(action: string, entry: Entry): Promise<void> {
    const root = this.store.activeProject()?.path ?? '';
    try {
      if (action === 'open') {
        await this.open(entry.path);
      } else if (action === 'copy-path') {
        await navigator.clipboard.writeText(entry.path);
      } else if (action === 'copy-relative') {
        await navigator.clipboard.writeText(entry.path.slice(root.length + 1));
      } else if (action === 'duplicate') {
        await this.show(await duplicateEntry(entry.path));
      } else if (action === 'reveal') {
        await openContainingFolder(entry.path);
      }
    } catch (error) {
      this.failure.set(String(error));
    }
  }

  private async open(path: string): Promise<void> {
    const project = this.store.activeProject()?.path;
    if (project && (await this.store.openTab(project, path))) {
      this.editorReveal.request({ project, path, position: null });
    }
  }

  private tabsUnder(path: string): string[] {
    const project = this.store.activeProject();
    const tabs = project ? fileTabs(project) : [];
    return tabs.filter((tab) => isSamePath(tab, path) || isPathInside(tab, path));
  }

  private hasUnsaved(path: string): boolean {
    const project = this.store.activeProject()?.path;
    return !!project && this.tabsUnder(path).some((tab) => this.store.hasDraft(project, tab));
  }

  private async closeTabs(path: string): Promise<void> {
    const project = this.store.activeProject()?.path;
    for (const tab of project ? this.tabsUnder(path) : []) {
      await this.store.closeTab(project!, tab);
    }
  }

  private async show(path: string): Promise<void> {
    const root = this.root();
    for (let folder = parentFolder(path); root !== null && isPathInside(folder, root); folder = parentFolder(folder)) {
      this.setExpanded(folder, true);
    }
    await this.refresh();
    this.cursor.set(path);
  }

  async refresh(): Promise<void> {
    await Promise.all([this.changes.refresh(), this.reread()]);
  }

  protected async reread(): Promise<void> {
    const root = this.store.activeProject()?.path ?? null;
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
    this.scrollTop.set(this.tree().nativeElement.scrollTop);
  }

  focus(): void {
    this.tree().nativeElement.focus();
  }

  protected isCut(row: TreeRow): boolean {
    const cut = this.cut();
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

  private onClipboardKey(event: KeyboardEvent): boolean {
    const action = treeClipboardAction(this.rows(), this.cursorIndex(), event);
    const row = this.rows()[this.cursorIndex()];
    const root = this.root();
    if (!action || !row || root === null || (action === 'cancel' && !this.cut())) {
      return false;
    }
    event.preventDefault();
    if (action === 'cancel') {
      this.setCut(null);
    } else if (action === 'cut') {
      this.failure.set(null);
      this.setCut({ path: row.id, name: row.name, isFolder: row.kind === 'folder' });
    } else {
      const folder = folderFor(root, row);
      if (folder !== null && !event.repeat) {
        void this.paste(folder);
      }
    }
    return true;
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.target === event.currentTarget && this.onClipboardKey(event)) {
      return;
    }
    if (event.target !== event.currentTarget || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) {
      return;
    }
    const action = treeKeyAction(this.rows(), this.cursorIndex(), event.key);
    if (!action) {
      return;
    }
    event.preventDefault();
    const row = this.rows()[action.index];
    this.cursor.set(row.id);
    if (action.kind === 'rename') {
      this.failure.set(null);
      this.renaming.set({ path: row.id, name: row.name, isFolder: row.kind === 'folder' });
    } else if (action.kind === 'open') {
      this.choose(row.id);
    } else if (action.kind !== 'move') {
      this.setExpanded(row.id, action.kind === 'expand');
    }
    this.reveal(action.index);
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
    const tree = this.tree().nativeElement;
    const target = event.target as Element;
    const onScrollbar = target === tree && event.offsetX >= tree.clientWidth;
    if (event.button !== 0 || onScrollbar || target.closest('.file-tree__row')) {
      return;
    }
    event.preventDefault();
    (document.activeElement as HTMLElement | null)?.blur();
  }

  protected onMouseDown(event: MouseEvent): void {
    if (event.button === 1) {
      event.preventDefault();
    }
  }

  protected onAuxClick(event: MouseEvent, row: TreeRow): void {
    const project = this.store.activeProject()?.path;
    if (event.button === 1 && row.kind === 'file' && project) {
      event.preventDefault();
      void this.store.openTabBehind(project, row.id);
    }
  }

  private showRoot(root: string | null): void {
    this.drag.cancel();
    this.root.set(root);
    const project = this.store.activeProject();
    this.expanded.set(new Set(project?.expanded ?? []));
    this.draft.set(null);
    this.renaming.set(null);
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
    const root = this.root();
    if (root !== null) {
      void this.store.setExpandedFolders(root, [...this.expanded()]);
    }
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
