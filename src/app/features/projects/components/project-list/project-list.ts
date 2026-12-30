import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  output,
  signal,
  untracked,
} from '@angular/core';

import { DataStore } from '../../../../data/data-store';
import { folderExists, gitBranch } from '../../../../data/projects/folders/project-folders';
import { projectName } from '../../../../data/projects/list/project-name';
import { dropIndex } from '../../../../data/projects/workspace/drop-index';
import { isDiffTab, isTerminalTab, tabKey } from '../../../../data/projects/workspace/tab-kinds';
import { Button } from '../../../../shared/button/button';
import { ContextMenu, MenuItem } from '../../../../shared/context-menu/context-menu';
import { Dialog } from '../../../../shared/dialog/dialog';
import { DRAG_THRESHOLD } from '../../../../shared/drag/drag-threshold';
import { Icon } from '../../../../shared/icon/icon';
import { systemFor } from '../../../../data/values/system/system';
import { shortcutFor } from '../../../../shared/shortcuts/shortcuts';
import { OpenFolderButton } from '../open-folder-button/open-folder-button';
import { buildProjectRows, filterProjectRows } from './project-list-rows';

import { AgentStatusMark } from '../../../terminals/components/agent-status-mark/agent-status-mark';
import { AgentStates } from '../../../terminals/logic/agent-states';
import { TerminalSessions } from '../../../terminals/logic/terminal-sessions';
import { DiffViews } from '../../../changes/logic/diff-views';
import { EditorReveal } from '../../../editor/logic/view/editor-reveal';
import { texts } from '../../../../texts/texts';

@Component({
  selector: 'nt-project-list',
  imports: [AgentStatusMark, Button, ContextMenu, Dialog, Icon, OpenFolderButton],
  templateUrl: './project-list.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'l-flex l-flex--column l-flex--gap-2', '(window:focus)': 'refresh()' },
})
export class ProjectList {
  protected readonly texts = texts;
  private readonly store = inject(DataStore);
  protected readonly states = inject(AgentStates);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  private readonly branches = signal<ReadonlyMap<string, string>>(new Map());
  private readonly missingPaths = signal<ReadonlySet<string>>(new Set());
  private refreshCount = 0;
  private press: { path: string; y: number } | null = null;
  private dragged = false;
  private readonly system = systemFor(navigator.userAgent);
  private readonly sessions = inject(TerminalSessions);
  private readonly diffs = inject(DiffViews);
  private readonly reveal = inject(EditorReveal);

  private readonly watched = computed(() =>
    JSON.stringify(this.store.projects().map((project) => project.path)),
  );

  private readonly allRows = computed(() =>
    buildProjectRows(
      this.store.projects(),
      this.store.activeProject()?.path ?? null,
      this.branches(),
      this.missingPaths(),
    ),
  );
  protected readonly query = signal('');
  protected readonly rows = computed(() => filterProjectRows(this.allRows(), this.query()));
  readonly hide = output();
  readonly settings = output();
  readonly projectSettings = output<string>();

  protected readonly menu = signal<{ x: number; y: number; path: string } | null>(null);
  protected readonly menuItems = computed<readonly MenuItem[]>(() => [
    { id: 'settings', icon: 'settings', label: texts().projects.projectSettings },
    { id: 'remove', icon: 'trash', label: texts().common.delete, danger: true, separated: true },
  ]);

  protected readonly saveFailed = signal(false);
  protected readonly drag = signal<{ path: string; index: number } | null>(null);
  protected readonly dropMark = computed(() => {
    const drag = this.drag();
    if (!drag) {
      return null;
    }
    const others = this.rows().filter((row) => row.path !== drag.path);
    const next = others[drag.index];
    return next ? { path: next.path, after: false } : { path: others.at(-1)?.path, after: true };
  });
  protected readonly worktreesOpen = signal(false);
  protected readonly projectToRemove = signal<{ path: string; drafts: boolean } | null>(null);
  protected readonly stopAsking = signal(false);
  protected readonly projectToRemoveName = computed(() => {
    const path = this.projectToRemove()?.path;
    return path && projectName(path, this.store.projects().find((project) => project.path === path));
  });

  constructor() {
    effect(() => {
      this.watched();
      untracked(() => void this.refresh());
    });
    const onShortcut = (event: KeyboardEvent) => void this.onProjectShortcut(event);
    window.addEventListener('keydown', onShortcut, { capture: true });
    inject(DestroyRef).onDestroy(() =>
      window.removeEventListener('keydown', onShortcut, { capture: true }),
    );
  }

  protected async refresh(): Promise<void> {
    const refresh = ++this.refreshCount;
    const results = await Promise.all(
      this.store.projects().map(async ({ path }) => {
        const exists = await folderExists(path).catch(() => true);
        const branch = exists ? await gitBranch(path).catch(() => null) : null;
        return { path, exists, branch };
      }),
    );
    if (refresh !== this.refreshCount) {
      return;
    }
    this.missingPaths.set(new Set(results.filter((result) => !result.exists).map((r) => r.path)));
    this.branches.set(
      new Map(results.flatMap(({ path, branch }) => (branch ? [[path, branch]] : []))),
    );
  }

  private async onProjectShortcut(event: KeyboardEvent): Promise<void> {
    const press = shortcutFor(event, this.store.shortcuts(), this.system);
    if (press?.id !== 'go-to-project' || press.number === null) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    const project = this.store.projects()[press.number - 1];
    if (project && !event.repeat && !document.querySelector('dialog[open]')) {
      await this.choose(project.path);
      this.focusActiveTab();
    }
  }

  private focusActiveTab(): void {
    const project = this.store.activeProject();
    const tab = project?.tabs.find((open) => tabKey(open) === project.activeTab);
    if (!project || !tab) {
      return;
    }
    if (isTerminalTab(tab)) {
      this.sessions.focus(tab.id);
    } else if (isDiffTab(tab)) {
      this.diffs.requestFocus(project.path, tab.path);
    } else {
      this.reveal.request({ project: project.path, path: tab, position: null });
    }
  }

  protected openMenu(event: MouseEvent, path: string): void {
    event.preventDefault();
    this.cancelPress();
    const target = event.target as HTMLElement;
    const box = target.getBoundingClientRect();
    this.menu.set({ x: event.clientX || box.left, y: event.clientY || box.bottom, path });
  }

  protected chooseMenuItem(id: string): void {
    const path = this.menu()?.path;
    this.menu.set(null);
    if (path !== undefined) {
      afterNextRender(
        () => (id === 'remove' ? void this.requestRemove(path) : this.projectSettings.emit(path)),
        { injector: this.injector },
      );
    }
  }

  protected startPress(event: PointerEvent, path: string): void {
    this.dragged = false;
    if (event.button !== 0 || this.query()) {
      return;
    }
    this.press = { path, y: event.clientY };
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  }

  protected movePress(event: PointerEvent): void {
    const press = this.press;
    if (!press || (!this.drag() && Math.abs(event.clientY - press.y) < DRAG_THRESHOLD)) {
      return;
    }
    const middles = [...this.element.querySelectorAll<HTMLElement>('.project-list__item')]
      .filter((item) => item.dataset['path'] !== press.path)
      .map((item) => item.getBoundingClientRect())
      .map((box) => box.top + box.height / 2);
    this.dragged = true;
    this.drag.set({ path: press.path, index: dropIndex(middles, event.clientY) });
  }

  protected async endPress(): Promise<void> {
    const drag = this.drag();
    this.cancelPress();
    if (drag) {
      await this.move(drag.path, drag.index);
    }
  }

  protected cancelPress(): void {
    this.press = null;
    this.drag.set(null);
  }

  protected moveWithKey(event: Event, path: string, step: number): void {
    event.preventDefault();
    const index = this.store.projects().findIndex((project) => project.path === path) + step;
    if (!this.query() && index >= 0 && index < this.store.projects().length) {
      void this.move(path, index).then(() =>
        afterNextRender(() => this.focusProject(index), { injector: this.injector }),
      );
    }
  }

  protected async toggle(path: string, collapsed: boolean): Promise<void> {
    if (this.dragged) {
      this.dragged = false;
      return;
    }
    this.report(await this.store.setProjectCollapsed(path, collapsed));
  }

  protected async choose(path: string): Promise<void> {
    this.report(await this.store.activateProject(path));
  }

  protected async requestRemove(path: string): Promise<void> {
    const drafts = this.store.hasProjectDrafts(path);
    if (!drafts && this.store.removeProjectUnasked()) {
      return this.remove(path);
    }
    this.stopAsking.set(false);
    this.projectToRemove.set({ path, drafts });
  }

  protected async confirmRemove(): Promise<void> {
    const asked = this.projectToRemove();
    this.closeRemove();
    if (!asked) {
      return;
    }
    if (!asked.drafts && this.stopAsking()) {
      this.report(await this.store.setRemoveProjectUnasked(true));
    }
    await this.remove(asked.path);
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

  private async move(path: string, index: number): Promise<void> {
    if (this.store.projects()[index]?.path !== path) {
      this.report(await this.store.moveProject(path, index));
    }
  }

  private report(saved: boolean): void {
    this.saveFailed.set(!saved);
  }

  private focusProject(index: number): void {
    const names = this.element.querySelectorAll<HTMLElement>('.project-list__title');
    names[Math.min(index, names.length - 1)]?.focus();
  }
}
