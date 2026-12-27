import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  EnvironmentInjector,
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
import { readTextFile } from '../../../../data/files/text-files';
import { formatErrorMessage } from '../../../../data/terminals/agent-message';
import { fileName, isSamePath, parentFolder } from '../../../../data/values/paths/file-paths';
import { Button } from '../../../../shared/button/button';
import { ContextMenu, MenuItem } from '../../../../shared/context-menu/context-menu';
import { Icon } from '../../../../shared/icon/icon';
import {
  anchoredScrollTop,
  scrollTopShowing,
  visibleIndexes,
} from '../../../../shared/list-window/list-window';
import { shortcutFor, systemFor } from '../../../../shared/shortcuts/shortcuts';
import { EditorDocuments } from '../../../editor/logic/editor-documents';
import { EditorReveal } from '../../../editor/logic/editor-reveal';
import { fileIcon } from '../../../files/logic/file-icons';
import { AgentSending } from '../../../terminals/logic/agent-sending';
import { ProjectErrors } from '../../logic/project-errors';
import { errorFileContent } from './errors-list-content';
import { errorsListKeyAction } from './errors-list-keys';
import { ErrorRow, ErrorsListRow, buildErrorRows } from './errors-list-rows';

const NO_ERRORS = 'No hay errores de TypeScript';
const INSTALL_HINT = 'ejecuta «npm install»';
const MENU_ITEMS: readonly MenuItem[] = [{ id: 'send', label: 'Enviar al agente', icon: 'bot' }];

interface RowMenu {
  x: number;
  y: number;
  project: string;
  row: ErrorRow;
}

@Component({
  selector: 'nt-errors-list',
  imports: [Button, ContextMenu, Icon],
  templateUrl: './errors-list.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'l-flex l-flex--column l-flex--fill l-flex--gap-2' },
})
export class ErrorsList {
  private readonly store = inject(DataStore);
  private readonly errors = inject(ProjectErrors);
  private readonly reveal = inject(EditorReveal);
  private readonly documents = inject(EditorDocuments);
  private readonly sending = inject(AgentSending);
  private readonly injector = inject(EnvironmentInjector);
  private readonly system = systemFor(navigator.userAgent);
  private readonly list = viewChild.required<ElementRef<HTMLElement>>('list');
  private readonly scrollTop = signal(0);
  private readonly viewportSize = signal(0);
  private readonly rowSize = signal(0);
  private readonly collapsed = signal<ReadonlySet<string>>(new Set());
  private shownIds: string[] = [];

  protected readonly iconOf = fileIcon;
  protected readonly menuItems = MENU_ITEMS;
  protected readonly menu = signal<RowMenu | null>(null);
  protected readonly enabled = this.errors.enabled;
  protected readonly root = this.errors.root;
  protected readonly saveFailed = linkedSignal({ source: this.root, computation: () => false });
  protected readonly rows = computed(() => buildErrorRows(this.errors.files(), this.collapsed()));
  protected readonly failure = computed(() => this.errors.current()?.failure ?? null);
  protected readonly serverFailure = this.errors.serverFailure;
  protected readonly missing = computed(() => {
    const current = this.errors.current();
    const root = this.root();
    if (root === null || current?.setup !== 'ready' || !current.missing.length) {
      return null;
    }
    const folders = current.missing.map((config) => {
      const folder = parentFolder(config);
      return `«${isSamePath(folder, root) ? fileName(root) : fileName(folder)}»`;
    });
    return `No hay TypeScript instalado en ${[...new Set(folders)].join(', ')}: ${INSTALL_HINT}.`;
  });
  protected readonly message = computed(() => {
    if (this.enabled() !== true) {
      return null;
    }
    const current = this.errors.current();
    switch (current?.setup) {
      case 'no-config':
        return 'Este proyecto no tiene configuración de TypeScript';
      case 'no-typescript':
        return `No hay TypeScript instalado en este proyecto: ${INSTALL_HINT}`;
      case 'no-node':
        return 'No se encuentra Node';
    }
    if (this.errors.files().length) {
      return null;
    }
    if (this.errors.checking()) {
      return 'Comprobando…';
    }
    return current?.failure ? null : NO_ERRORS;
  });
  protected readonly clean = computed(() => this.message() === NO_ERRORS);
  private readonly chosen = linkedSignal<string | null, string | null>({
    source: this.root,
    computation: () => null,
  });
  protected readonly cursorIndex = linkedSignal<
    { rows: ErrorsListRow[]; chosen: string | null },
    number
  >({
    source: () => ({ rows: this.rows(), chosen: this.chosen() }),
    computation: ({ rows, chosen }, previous) => {
      const found = rows.findIndex((row) => row.id === chosen);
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
        this.shownIds = [];
        this.cursorIndex.set(0);
        this.list().nativeElement.scrollTop = 0;
        this.scrollTop.set(0);
      });
    });
    afterRenderEffect(() => {
      const ids = this.rows().map((row) => row.id);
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
      const row = this.list().nativeElement.querySelector<HTMLElement>('.errors-list__row');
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

  protected async check(): Promise<void> {
    const root = this.root();
    if (root !== null) {
      this.saveFailed.set(!(await this.store.setErrorCheck(root, true)));
    }
  }

  protected onScroll(): void {
    this.scrollTop.set(this.list().nativeElement.scrollTop);
  }

  protected onClick(index: number): void {
    const row = this.rows()[index];
    this.chosen.set(row.id);
    if (row.kind === 'file') {
      this.fold(row.path);
    } else {
      void this.open(row);
    }
  }

  protected openMenu(event: MouseEvent): void {
    event.preventDefault();
    const element = (event.target as HTMLElement).closest('.errors-list__row');
    const found = this.shown().find(({ index }) => element?.id === `errors-list-row-${index}`);
    if (!this.menu() && found) {
      this.showMenu(found.index, event.clientX, event.clientY);
    }
  }

  protected chooseInMenu(): void {
    const menu = this.menu();
    this.menu.set(null);
    if (menu) {
      afterNextRender(() => void this.send(menu.project, menu.row), { injector: this.injector });
    }
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (shortcutFor(event, this.system)?.id === 'send-to-agent') {
      event.preventDefault();
      const project = this.root();
      const row = this.rows()[this.cursorIndex()];
      if (!event.repeat && project !== null && row?.kind === 'error') {
        void this.send(project, row);
      }
      return;
    }
    if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
      event.preventDefault();
      this.openMenuAtCursor();
      return;
    }
    if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) {
      return;
    }
    const rows = this.rows();
    const action = errorsListKeyAction(rows, this.cursorIndex(), event.key);
    if (!action) {
      return;
    }
    event.preventDefault();
    const row = rows[action.index];
    this.chosen.set(row.id);
    if (action.kind === 'fold') {
      this.fold(row.path);
    } else if (row.kind === 'error' && action.kind === 'open') {
      void this.open(row);
    }
    this.show(action.index);
  }

  private openMenuAtCursor(): void {
    const index = this.cursorIndex();
    this.show(index);
    const row = this.list().nativeElement.querySelector(`#errors-list-row-${index}`);
    if (row) {
      const { left, bottom } = row.getBoundingClientRect();
      this.showMenu(index, left, bottom);
    }
  }

  private showMenu(index: number, x: number, y: number): void {
    const project = this.root();
    const row = this.rows()[index];
    if (project !== null && row?.kind === 'error') {
      this.chosen.set(row.id);
      this.menu.set({ x, y, project, row });
    }
  }

  private async send(project: string, { path, error }: ErrorRow): Promise<void> {
    const edited = this.documents
      .openTexts()
      .find((open) => isSamePath(open.project, project) && isSamePath(open.path, path));
    const content = await errorFileContent(
      edited?.text.toString() ?? null,
      this.store.draftFor(project, path)?.text ?? null,
      () => readTextFile(path),
    );
    await this.sending.send(project, formatErrorMessage(project, path, error, content));
  }

  private fold(path: string): void {
    this.collapsed.update((collapsed) => {
      const next = new Set(collapsed);
      if (!next.delete(path)) {
        next.add(path);
      }
      return next;
    });
  }

  private async open({ path, line, column }: ErrorRow): Promise<void> {
    const project = this.root();
    if (project !== null && (await this.store.openTab(project, path))) {
      this.reveal.request({ project, path, position: { line, column: column - 1 } });
    }
  }

  private show(index: number): void {
    const element = this.list().nativeElement;
    element.scrollTop = scrollTopShowing(index, this.rowSize(), element.scrollTop, element.clientHeight);
    this.scrollTop.set(element.scrollTop);
  }
}
