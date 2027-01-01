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

import { ProjectsStore } from '../../../../data/store/projects-store';
import { SettingsStore } from '../../../../data/store/settings-store';
import { TabsStore } from '../../../../data/store/tabs-store';
import { fileName, isSamePath, parentFolder } from '../../../../data/values/paths/file-paths';
import { Button } from '../../../../shared/button/button';
import { ContextMenu, MenuItem } from '../../../../shared/context-menu/context-menu';
import { Icon } from '../../../../shared/icon/icon';
import {
  anchoredScrollTop,
  scrollTopShowing,
  visibleIndexes,
} from '../../../../shared/list-window/list-window';
import { systemFor } from '../../../../data/values/system/system';
import { formatShortcutFor, shortcutFor } from '../../../../shared/shortcuts/shortcuts';
import { EditorReveal } from '../../../editor/logic/view/panels/editor-reveal';
import { fileIcon } from '../../../files/logic/file-icons';
import { LanguageInstalls } from '../../../settings/logic/language-installs';
import { ProjectErrors } from '../../logic/project/project-errors';
import { findUsedLanguages } from './detection/errors-list-used-languages';
import { ErrorsListSending } from './errors-list-sending';
import { ListState, errorsListState } from './errors-list-state';
import { errorsListKeyAction } from './errors-list-keys';
import { ErrorRow, ErrorsListRow, buildErrorRows } from './errors-list-rows';
import { LanguageId } from '../../../../data/models';
import { failureText } from '../../../../texts/failures';
import { texts } from '../../../../texts/texts';

const NO_USED: ReadonlySet<LanguageId> = new Set();
const CLEAN_STATES: readonly ListState[] = ['noneAtAll', 'noTypeScriptErrors', 'noJavaScriptErrors'];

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
  private readonly settingsStore = inject(SettingsStore);
  private readonly projectsStore = inject(ProjectsStore);
  private readonly tabsStore = inject(TabsStore);
  private readonly errors = inject(ProjectErrors);
  private readonly languages = inject(LanguageInstalls);
  private readonly reveal = inject(EditorReveal);
  private readonly sender = inject(ErrorsListSending);
  private readonly injector = inject(EnvironmentInjector);
  private readonly system = systemFor(navigator.userAgent);
  private readonly list = viewChild.required<ElementRef<HTMLElement>>('list');
  private readonly scrollTop = signal(0);
  private readonly viewportSize = signal(0);
  private readonly rowSize = signal(0);
  private readonly collapsed = signal<ReadonlySet<string>>(new Set());
  private shownIds: string[] = [];
  private readonly used = signal<{ root: string; languages: ReadonlySet<LanguageId> } | null>(null);
  private readonly builds = signal<string | null>(null);


  protected readonly iconOf = fileIcon;
  protected readonly texts = texts;
  protected readonly menuItems = computed<readonly MenuItem[]>(() => [
    {
      id: 'send',
      label: texts().shortcuts.labels['send-to-agent'],
      icon: 'bot',
      shortcut: formatShortcutFor('send-to-agent', this.settingsStore.shortcuts(), this.system),
    },
  ]);
  protected readonly menu = signal<RowMenu | null>(null);
  protected readonly enabled = this.errors.enabled;
  protected readonly root = this.errors.root;
  protected readonly saveFailed = linkedSignal({ source: this.root, computation: () => false });
  protected readonly rows = computed(() => buildErrorRows(this.errors.files(), this.collapsed()));
  protected readonly failure = computed(() => {
    const failure = this.errors.current()?.failure;
    return failure ? failureText(failure) : null;
  });
  protected readonly serverFailures = this.errors.serverFailures;
  protected readonly checkHelp = computed(() =>
    this.builds() === this.root() ? texts().errors.javaCheckHelp : texts().errors.checkHelp,
  );
  protected readonly preparing = computed(() =>
    this.enabled() === true && this.errors.preparingJava()
      ? texts().errors.preparingJava
      : null,
  );
  private readonly absent = computed(() => {
    const installed = this.languages.installed();
    return this.languages.rows().filter(({ id, status }) => status !== 'unknown' && !installed.has(id));
  });
  protected readonly offer = computed(() => {
    const used = this.used();
    const languages = used && used.root === this.root() ? used.languages : NO_USED;
    return this.absent().filter(({ id }) => languages.has(id));
  });
  protected readonly installing = computed(() =>
    this.offer().some(({ status }) => status === 'installing'),
  );
  protected readonly missing = computed(() => {
    const current = this.errors.current();
    return current?.setup === 'ready' ? this.formatMissing('TypeScript', current.missing) : null;
  });
  protected readonly angularMissing = computed(() => {
    const current = this.errors.current();
    return current?.setup === 'ready' && this.languages.installed().has('angular')
      ? this.formatMissing('Angular', current.angularMissing)
      : null;
  });
  private readonly state = computed((): ListState | null => {
    if (this.enabled() !== true) {
      return null;
    }
    const current = this.errors.current();
    return errorsListState({
      setup: current?.setup ?? null,
      installed: this.languages.installed(),
      checksJava: this.errors.javaActive(),
      isPreparingJava: this.errors.preparingJava(),
      isDetectingLanguages: this.languages.rows().some(({ status }) => status === 'unknown'),
      isChecking: this.errors.checking(),
      hasFiles: this.errors.files().length > 0,
      hasOffer: this.offer().length > 0,
      hasFailure: !!current?.failure,
      hasServerFailures: this.errors.serverFailures().length > 0,
    });
  });
  protected readonly message = computed(() => {
    const state = this.state();
    if (state === null) {
      return null;
    }
    return state === 'checking' ? texts().common.checking : texts().errors[state];
  });
  protected readonly clean = computed(() => {
    const state = this.state();
    return state !== null && CLEAN_STATES.includes(state);
  });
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
    effect(() => {
      const root = this.root();
      this.errors.current();
      const isWanted = this.absent().length > 0 || this.enabled() !== true;
      untracked(() => void this.look(root, isWanted));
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

  private formatMissing(name: string, configs: readonly string[]): string | null {
    const root = this.root();
    if (root === null || !configs.length) {
      return null;
    }
    const folders = configs.map((config) => {
      const folder = parentFolder(config);
      return isSamePath(folder, root) ? fileName(root) : fileName(folder);
    });
    return texts().errors.notInstalledIn(name, [...new Set(folders)]);
  }

  focus(): void {
    this.list().nativeElement.focus();
  }

  protected async check(): Promise<void> {
    const root = this.root();
    if (root !== null) {
      this.saveFailed.set(!(await this.projectsStore.setErrorCheck(root, true)));
    }
  }

  protected async stopAsking(): Promise<void> {
    const root = this.root();
    if (root !== null) {
      this.saveFailed.set(!(await this.projectsStore.stopAskingErrorCheck(root)));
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
      afterNextRender(() => void this.sender.send(menu.project, menu.row), { injector: this.injector });
    }
  }

  protected installMissing(): void {
    const installed = this.languages.installed();
    const ids = this.offer().flatMap(({ id, requires }) =>
      requires && !installed.has(requires) ? [requires, id] : [id],
    );
    void this.languages.installInBackground([...new Set(ids)]);
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (shortcutFor(event, this.settingsStore.shortcuts(), this.system)?.id === 'send-to-agent') {
      event.preventDefault();
      const project = this.root();
      const row = this.rows()[this.cursorIndex()];
      if (!event.repeat && project !== null && row?.kind === 'error') {
        void this.sender.send(project, row);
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

  private fold(path: string): void {
    this.collapsed.update((collapsed) => {
      const next = new Set(collapsed);
      if (!next.delete(path)) {
        next.add(path);
      }
      return next;
    });
  }

  private async look(root: string | null, isWanted: boolean): Promise<void> {
    if (root === null || !isWanted) {
      return;
    }
    const absent = new Set(this.absent().map(({ id }) => id));
    const { languages, hasJavaBuild } = await findUsedLanguages(root, absent);
    this.builds.set(hasJavaBuild ? root : null);
    this.used.set({ root, languages });
  }

  private async open({ path, line, column }: ErrorRow): Promise<void> {
    const project = this.root();
    if (project !== null && (await this.tabsStore.openTab(project, path))) {
      this.reveal.request({ project, path, position: { line, column: column - 1 } });
    }
  }

  private show(index: number): void {
    const element = this.list().nativeElement;
    element.scrollTop = scrollTopShowing(index, this.rowSize(), element.scrollTop, element.clientHeight);
    this.scrollTop.set(element.scrollTop);
  }
}
