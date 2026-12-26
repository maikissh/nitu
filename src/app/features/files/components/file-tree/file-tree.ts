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
import { activeFile, fileTabs } from '../../../../data/projects/tabs';
import { visibleTabs } from '../../../../data/projects/zones';
import { GitChange } from '../../../../data/models';
import {
  duplicateEntry,
  openContainingFolder,
  renameEntry,
  trashEntry,
} from '../../../../data/files/file-actions';
import { createEntry } from '../../../../data/files/new-entry';
import { changeFor, readGitChanges } from '../../../../data/files/git-changes';
import { listFolder } from '../../../../data/projects/project-folders';
import { fileName, isPathInside, isSamePath, parentFolder, stemLength } from '../../../../data/values/paths/file-paths';
import { EditorDocuments } from '../../../editor/logic/editor-documents';
import { ContextMenu, MenuItem } from '../../../../shared/context-menu/context-menu';
import { Icon } from '../../../../shared/icon/icon';
import { treeIcon } from './file-tree-icons';
import { EditorReveal } from '../../../editor/logic/editor-reveal';
import {
  anchoredScrollTop,
  scrollTopShowing,
  visibleIndexes,
} from '../../../../shared/list-window/list-window';
import { treeKeyAction } from './file-tree-keys';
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
  { id: 'rename', label: 'Renombrar', icon: 'pencil', separated: true },
  { id: 'delete', label: 'Eliminar', icon: 'trash', danger: true },
];

const OPEN_ITEM: MenuItem = { id: 'open', label: 'Abrir', icon: 'file', separated: true };

interface Entry {
  path: string;
  name: string;
  isFolder: boolean;
}

const AUTO_REFRESH_MS = 2000;

@Component({
  selector: 'nt-file-tree',
  imports: [ContextMenu, Icon],
  templateUrl: './file-tree.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'l-flex l-flex--column l-flex--fill', '(window:focus)': 'refresh()' },
})
export class FileTree {
  private readonly store = inject(DataStore);
  private readonly documents = inject(EditorDocuments);
  private readonly editorReveal = inject(EditorReveal);
  private readonly changes = signal<GitChange[]>([]);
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
  private shownIds: string[] = [];

  protected readonly menu = signal<{ x: number; y: number; folder: string; entry: Entry | null } | null>(null);
  protected readonly menuItems = computed(() => {
    const entry = this.menu()?.entry;
    if (!entry) {
      return CREATE_ITEMS;
    }
    return [...CREATE_ITEMS, ...(entry.isFolder ? [] : [OPEN_ITEM]), ...ENTRY_ITEMS];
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
      const change = row.kind === 'message' || row.kind === 'draft' ? null : changeFor(this.changes(), row.id);
      return { index, row, change };
    });
  });
  protected readonly label = computed(() => {
    const root = this.root();
    return root === null ? 'Archivos' : `Archivos de ${fileName(root)}`;
  });

  constructor() {
    const timer = setInterval(() => void this.refreshWhileInUse(), AUTO_REFRESH_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
    const target = computed(() => this.store.activeProject()?.path);
    effect(() => {
      target();
      untracked(() => void this.refresh());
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
      this.documents.writes();
      untracked(() => void this.readChanges());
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
    } else if (entry && action === 'rename') {
      this.startRename(entry);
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

  private startRename(entry: Entry): void {
    if (this.canChange(entry)) {
      this.renaming.set(entry);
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
    const path = await renameEntry(entry.path, name);
    this.renaming.set(null);
    const project = this.store.activeProject();
    const seen =
      !entry.isFolder && project
        ? visibleTabs(project).find((tab) => isSamePath(tab, entry.path))
        : undefined;
    if (seen) {
      await this.store.activateTab(project!.path, seen);
      await this.open(path);
    }
    await this.closeTabs(entry.path);
    await this.show(path);
    if (!seen) {
      this.tree().nativeElement.focus();
    }
  }

  private async delete(entry: Entry): Promise<void> {
    try {
      await trashEntry(entry.path);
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
    const root = this.store.activeProject()?.path ?? null;
    if (root !== this.root()) {
      this.showRoot(root);
    }
    if (root === null) {
      return;
    }
    const changes = this.readChanges();
    const open = this.rows().filter((row) => row.expanded);
    await Promise.all([changes, ...[root, ...open.map((row) => row.id)].map((path) => this.listings.load(path))]);
  }

  private async refreshWhileInUse(): Promise<void> {
    if (this.refreshing || !document.hasFocus() || this.draft() || this.renaming() || this.menu()) {
      return;
    }
    this.refreshing = true;
    try {
      await this.refresh();
    } finally {
      this.refreshing = false;
    }
  }

  private async readChanges(): Promise<void> {
    const root = this.root();
    if (root === null) {
      this.changes.set([]);
      return;
    }
    const changes = await readGitChanges(root).catch(() => []);
    if (root === this.root()) {
      this.changes.set(changes);
    }
  }

  protected onScroll(): void {
    this.scrollTop.set(this.tree().nativeElement.scrollTop);
  }

  protected onKeydown(event: KeyboardEvent): void {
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
      this.startRename({ path: row.id, name: row.name, isFolder: row.kind === 'folder' });
    } else if (action.kind === 'open') {
      this.choose(row.id);
    } else if (action.kind !== 'move') {
      this.setExpanded(row.id, action.kind === 'expand');
    }
    this.reveal(action.index);
  }

  protected readonly iconOf = treeIcon;

  protected onClick(row: TreeRow): void {
    this.cursor.set(row.id);
    if (row.kind === 'file') {
      this.choose(row.id);
    } else if (row.kind === 'folder') {
      this.setExpanded(row.id, !row.expanded);
    }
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
