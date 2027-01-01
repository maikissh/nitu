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
import { listProjectFiles } from '../../../../data/search/project-search';
import { languagesUsedBy } from '../../../../data/settings/languages/languages';
import { readTextFile } from '../../../../data/files/contents/text-files';
import { formatErrorMessage } from '../../../../data/terminals/agents/agent-message';
import { fileName, isSamePath, joinPath, parentFolder } from '../../../../data/values/paths/file-paths';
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
import { EditorDocuments } from '../../../editor/logic/documents/registry/editor-documents';
import { EditorReveal } from '../../../editor/logic/view/panels/editor-reveal';
import { fileIcon } from '../../../files/logic/file-icons';
import { LanguageInstalls } from '../../../settings/logic/language-installs';
import { AgentSending } from '../../../terminals/logic/agents/agent-sending';
import { ProjectErrors } from '../../logic/project/project-errors';
import { errorFileContent } from './errors-list-content';
import { errorsListKeyAction } from './errors-list-keys';
import { declaresAngular } from './errors-list-manifest';
import { declaresSpringBoot, isJavaBuildFile } from '../../logic/java/java-diagnostics';
import { ErrorRow, ErrorsListRow, buildErrorRows } from './errors-list-rows';
import { LanguageId } from '../../../../data/models';
import { failureText } from '../../../../texts/failures';
import { texts } from '../../../../texts/texts';

const NO_USED: ReadonlySet<LanguageId> = new Set();
const WEB_LANGUAGES: readonly LanguageId[] = ['html', 'css', 'scss'];

type ListState =
  | 'checking'
  | 'noneAtAll'
  | 'noTypeScriptErrors'
  | 'noJavaScriptErrors'
  | 'nothingToCheck'
  | 'noTypeScriptConfig'
  | 'noTypeScript'
  | 'noNode';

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
  private readonly store = inject(DataStore);
  private readonly errors = inject(ProjectErrors);
  private readonly languages = inject(LanguageInstalls);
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
  private readonly used = signal<{ root: string; languages: ReadonlySet<LanguageId> } | null>(null);
  private readonly builds = signal<string | null>(null);


  protected readonly iconOf = fileIcon;
  protected readonly texts = texts;
  protected readonly menuItems = computed<readonly MenuItem[]>(() => [
    {
      id: 'send',
      label: texts().shortcuts.labels['send-to-agent'],
      icon: 'bot',
      shortcut: formatShortcutFor('send-to-agent', this.store.shortcuts(), this.system),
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
    const installed = this.languages.installed();
    if (this.errors.preparingJava() && !this.errors.files().length) {
      return null;
    }
    const checksJava = this.errors.javaActive();
    if (![...WEB_LANGUAGES, 'typescript' as const, 'javascript' as const].some((id) => installed.has(id))) {
      if (this.languages.rows().some(({ status }) => status === 'unknown')) {
        return 'checking';
      }
      if (this.errors.files().length || this.offer().length) {
        return null;
      }
      if (this.errors.checking()) {
        return 'checking';
      }
      if (checksJava) {
        return this.errors.serverFailures().length ? null : 'noneAtAll';
      }
      return 'nothingToCheck';
    }
    const checksWeb = WEB_LANGUAGES.some((language) => installed.has(language));
    const checksOther = checksWeb || checksJava;
    switch (current?.setup) {
      case 'no-config':
        if (checksOther) {
          break;
        }
        return 'noTypeScriptConfig';
      case 'no-typescript':
        if (checksJava || (checksWeb && this.errors.files().length)) {
          break;
        }
        return 'noTypeScript';
      case 'no-node':
        return 'noNode';
    }
    if (this.errors.files().length) {
      return null;
    }
    if (this.errors.checking()) {
      return 'checking';
    }
    if (current?.failure || (checksJava && this.errors.serverFailures().length)) {
      return null;
    }
    if (installed.has('angular') || checksOther) {
      return 'noneAtAll';
    }
    return installed.has('typescript') ? 'noTypeScriptErrors' : 'noJavaScriptErrors';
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

  private async look(root: string | null, isWanted: boolean): Promise<void> {
    if (root === null || !isWanted) {
      return;
    }
    const files = await listProjectFiles(root).catch(() => []);
    const languages = new Set(languagesUsedBy(files));
    const buildFiles = files.filter(isJavaBuildFile);
    this.builds.set(buildFiles.length ? root : null);
    if (buildFiles.length) {
      languages.add('java');
    }
    if (
      this.absent().some(({ id }) => id === 'spring-boot') &&
      (await this.usesSpringBoot(root, buildFiles))
    ) {
      languages.add('spring-boot');
    }
    if (this.absent().some(({ id }) => id === 'angular') && (await this.usesAngular(root, files))) {
      languages.add('angular');
    }
    this.used.set({ root, languages });
  }

  private async usesAngular(root: string, files: readonly string[]): Promise<boolean> {
    const manifests = files.filter(
      (each) => fileName(each) === 'package.json' && !each.includes('node_modules'),
    );
    for (const file of manifests) {
      const content = await readTextFile(joinPath(root, file)).catch(() => null);
      if (content?.kind === 'text' && declaresAngular(content.text)) {
        return true;
      }
    }
    return false;
  }

  private async usesSpringBoot(root: string, buildFiles: readonly string[]): Promise<boolean> {
    for (const file of buildFiles) {
      const content = await readTextFile(joinPath(root, file)).catch(() => null);
      if (content?.kind === 'text' && declaresSpringBoot(content.text)) {
        return true;
      }
    }
    return false;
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
      this.saveFailed.set(!(await this.store.setErrorCheck(root, true)));
    }
  }

  protected async stopAsking(): Promise<void> {
    const root = this.root();
    if (root !== null) {
      this.saveFailed.set(!(await this.store.stopAskingErrorCheck(root)));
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

  protected installMissing(): void {
    const installed = this.languages.installed();
    const ids = this.offer().flatMap(({ id, requires }) =>
      requires && !installed.has(requires) ? [requires, id] : [id],
    );
    void this.languages.installInBackground([...new Set(ids)]);
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (shortcutFor(event, this.store.shortcuts(), this.system)?.id === 'send-to-agent') {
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
