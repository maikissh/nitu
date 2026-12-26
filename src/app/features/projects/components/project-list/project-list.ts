import {
  ChangeDetectionStrategy,
  Component,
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
import { folderExists, gitBranch } from '../../../../data/projects/project-folders';
import { projectName } from '../../../../data/projects/project-name';
import { dropIndex } from '../../../../data/projects/drop-index';
import { Button } from '../../../../shared/button/button';
import { ContextMenu } from '../../../../shared/context-menu/context-menu';
import { Dialog } from '../../../../shared/dialog/dialog';
import { DRAG_THRESHOLD } from '../../../../shared/drag/drag-threshold';
import { Icon } from '../../../../shared/icon/icon';
import { OpenFolderButton } from '../open-folder-button/open-folder-button';
import { buildProjectRows, filterProjectRows } from './project-list-rows';

import { AgentStatusMark } from '../../../terminals/components/agent-status-mark/agent-status-mark';
import { AgentStates } from '../../../terminals/logic/agent-states';

@Component({
  selector: 'nt-project-list',
  imports: [AgentStatusMark, Button, ContextMenu, Dialog, Icon, OpenFolderButton],
  templateUrl: './project-list.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'l-flex l-flex--column l-flex--gap-2', '(window:focus)': 'refresh()' },
})
export class ProjectList {
  private readonly store = inject(DataStore);
  protected readonly states = inject(AgentStates);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  private readonly branches = signal<ReadonlyMap<string, string>>(new Map());
  private readonly missingPaths = signal<ReadonlySet<string>>(new Set());
  private refreshCount = 0;
  private press: { path: string; y: number } | null = null;
  private dragged = false;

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
  protected readonly menuItems = [{ id: 'settings', icon: 'settings', label: 'Ajustes del proyecto' }] as const;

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
  protected readonly projectToRemove = signal<string | null>(null);
  protected readonly projectToRemoveName = computed(() => {
    const path = this.projectToRemove();
    return path && projectName(path, this.store.projects().find((project) => project.path === path));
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

  protected openMenu(event: MouseEvent, path: string): void {
    event.preventDefault();
    this.cancelPress();
    const target = event.target as HTMLElement;
    const box = target.getBoundingClientRect();
    this.menu.set({ x: event.clientX || box.left, y: event.clientY || box.bottom, path });
  }

  protected openProjectSettings(): void {
    const path = this.menu()?.path;
    this.menu.set(null);
    if (path !== undefined) {
      afterNextRender(() => this.projectSettings.emit(path), { injector: this.injector });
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
