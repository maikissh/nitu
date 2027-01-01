import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  output,
  signal,
} from '@angular/core';

import { DraftsStore } from '../../../../data/store/drafts-store';
import { ProjectsStore } from '../../../../data/store/projects-store';
import { SettingsStore } from '../../../../data/store/settings-store';
import { projectName } from '../../../../data/projects/list/project-name';
import { worktreesOf } from '../../../../data/projects/worktrees/worktrees';
import { findProject } from '../../../../data/projects/list/projects';
import { originalProject } from '../../../../data/projects/worktrees/original-project';
import { mostUrgentStatus } from '../../../../data/terminals/agents/agent-status';
import { dropIndex } from '../../../../data/projects/workspace/drop-index';
import { isDiffTab, isTerminalTab, tabKey } from '../../../../data/projects/workspace/tab-kinds';
import { Button } from '../../../../shared/button/button';
import { ContextMenu, MenuItem } from '../../../../shared/context-menu/context-menu';
import { Dialog } from '../../../../shared/dialog/dialog';
import { DRAG_THRESHOLD } from '../../../../shared/drag/drag-threshold';
import { Icon } from '../../../../shared/icon/icon';
import { systemFor } from '../../../../data/values/system/system';
import { shortcutFor } from '../../../../shared/shortcuts/shortcuts';
import { ProjectWorktrees } from '../../logic/worktrees/project-worktrees';
import { OpenFolderButton } from '../open-folder-button/open-folder-button';
import { WorktreeForm } from '../worktree-form/worktree-form';
import { WorktreeRemoval } from '../worktree-removal/worktree-removal';
import {
  ProjectCard,
  ProjectRow,
  buildProjectRows,
  filterProjectRows,
} from './project-list-rows';

import { AgentStatusMark } from '../../../terminals/components/agent-status-mark/agent-status-mark';
import { AgentStates } from '../../../terminals/logic/agents/agent-states';
import { TerminalSessions } from '../../../terminals/logic/sessions/terminal-sessions';
import { DiffViews } from '../../../changes/logic/diff-views';
import { EditorReveal } from '../../../editor/logic/view/panels/editor-reveal';
import { texts } from '../../../../texts/texts';

@Component({
  selector: 'nt-project-list',
  imports: [AgentStatusMark, Button, ContextMenu, Dialog, Icon, OpenFolderButton, WorktreeForm, WorktreeRemoval],
  templateUrl: './project-list.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'l-flex l-flex--column l-flex--gap-2' },
})
export class ProjectList {
  protected readonly texts = texts;
  private readonly projectsStore = inject(ProjectsStore);
  private readonly settingsStore = inject(SettingsStore);
  private readonly draftsStore = inject(DraftsStore);
  protected readonly states = inject(AgentStates);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  private press: { path: string; y: number } | null = null;
  private dragged = false;
  private readonly system = systemFor(navigator.userAgent);
  private readonly sessions = inject(TerminalSessions);
  private readonly diffs = inject(DiffViews);
  private readonly reveal = inject(EditorReveal);
  private readonly worktrees = inject(ProjectWorktrees);

  private readonly allRows = computed(() =>
    buildProjectRows(
      this.projectsStore.projects(),
      this.projectsStore.activeProject()?.path ?? null,
      this.worktrees.cards(),
    ),
  );
  protected readonly query = signal('');
  protected readonly rows = computed(() => filterProjectRows(this.allRows(), this.query()));
  readonly hide = output();
  readonly settings = output();
  readonly projectSettings = output<string>();

  protected readonly menu = signal<{ x: number; y: number; path: string; card?: ProjectCard } | null>(null);
  protected readonly menuItems = computed<readonly MenuItem[]>(() => {
    const card = this.menu()?.card;
    if (card) {
      const { worktreeRemoval, removeFromList } = texts().projects;
      const label = card.missing ? removeFromList : worktreeRemoval.title;
      return [{ id: 'delete-worktree', icon: 'trash', label, danger: true }];
    }
    return [
      { id: 'worktree', icon: 'plus', label: texts().projects.newWorktree },
      { id: 'settings', icon: 'settings', label: texts().projects.projectSettings },
      { id: 'remove', icon: 'trash', label: texts().common.delete, danger: true, separated: true },
    ];
  });
  protected readonly worktreeToRemove = signal<{ project: string; path: string } | null>(null);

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
  protected readonly worktreeProject = signal<string | null>(null);
  protected readonly projectToRemove = signal<{ path: string; drafts: boolean } | null>(null);
  protected readonly stopAsking = signal(false);
  protected readonly projectToRemoveName = computed(() => {
    const path = this.projectToRemove()?.path;
    return path && projectName(path, findProject(this.projectsStore.projects(), path));
  });

  constructor() {
    const onShortcut = (event: KeyboardEvent) => void this.onProjectShortcut(event);
    window.addEventListener('keydown', onShortcut, { capture: true });
    inject(DestroyRef).onDestroy(() =>
      window.removeEventListener('keydown', onShortcut, { capture: true }),
    );
  }

  private async onProjectShortcut(event: KeyboardEvent): Promise<void> {
    const press = shortcutFor(event, this.settingsStore.shortcuts(), this.system);
    if (press?.id !== 'go-to-project' || press.number === null) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    const [target] = this.allRows()
      .flatMap((row) => row.cards.map((card) => ({ row, card })))
      .slice(press.number - 1);
    if (target && !event.repeat && !document.querySelector('dialog[open]')) {
      await this.choose(target.row, target.card);
      this.focusActiveTab();
    }
  }

  private focusActiveTab(): void {
    const project = this.projectsStore.activeProject();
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

  protected openMenu(event: MouseEvent, path: string, card?: ProjectCard): void {
    event.preventDefault();
    event.stopPropagation();
    this.cancelPress();
    const target = event.target as HTMLElement;
    const box = target.getBoundingClientRect();
    this.menu.set({ x: event.clientX || box.left, y: event.clientY || box.bottom, path, card });
  }

  protected chooseMenuItem(id: string): void {
    const menu = this.menu();
    this.menu.set(null);
    if (menu) {
      afterNextRender(() => this.runMenuItem(id, menu.path, menu.card), { injector: this.injector });
    }
  }

  protected requestDeleteWorktree(project: string, card: ProjectCard): void {
    this.worktreeToRemove.set({ project, path: card.path });
  }

  protected showRemovedWorktree(project: string): void {
    this.worktreeToRemove.set(null);
    const index = this.rows().findIndex((row) => row.path === project);
    afterNextRender(() => this.focusProject(Math.max(index, 0)), { injector: this.injector });
  }

  protected newWorktree(): void {
    const active = this.projectsStore.activeProject()?.path;
    const project = active && originalProject(this.projectsStore.projects(), active)?.path;
    this.worktreeProject.set(project || (this.rows()[0]?.path ?? null));
  }

  protected showNewWorktree(): void {
    this.worktreeProject.set(null);
    afterNextRender(() => this.focusNewWorktree(), { injector: this.injector });
  }

  private runMenuItem(id: string, path: string, card?: ProjectCard): void {
    if (id === 'delete-worktree' && card) {
      this.requestDeleteWorktree(path, card);
    } else if (id === 'worktree') {
      this.worktreeProject.set(path);
    } else if (id === 'remove') {
      void this.requestRemove(path);
    } else {
      this.projectSettings.emit(path);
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
    const index = this.allRows().findIndex((row) => row.path === path) + step;
    if (!this.query() && index >= 0 && index < this.allRows().length) {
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
    this.report(await this.projectsStore.setProjectCollapsed(path, collapsed));
  }

  protected projectStatus(row: ProjectRow) {
    return mostUrgentStatus(row.cards.map((card) => this.states.statusIn(card.path)));
  }

  protected async choose(row: ProjectRow, card: ProjectCard): Promise<void> {
    if (card.open) {
      this.report(await this.projectsStore.activateProject(card.path));
    } else if (!card.missing) {
      this.report(await this.projectsStore.openWorktree(row.path, card.path));
    }
  }

  protected async requestRemove(path: string): Promise<void> {
    const drafts = this.projectPaths(path).some((own) => this.draftsStore.hasProjectDrafts(own));
    if (!drafts && this.projectsStore.removeProjectUnasked()) {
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
      this.report(await this.projectsStore.setRemoveProjectUnasked(true));
    }
    await this.remove(asked.path);
  }

  protected closeRemove(): void {
    this.projectToRemove.set(null);
  }

  private async remove(path: string): Promise<void> {
    const index = this.rows().findIndex((row) => row.path === path);
    const paths = this.projectPaths(path);
    const removed = await this.projectsStore.removeProject(path);
    this.report(removed);
    if (removed) {
      paths.forEach((own) => void this.draftsStore.discardProjectDrafts(own));
      afterNextRender(() => this.focusProject(index), { injector: this.injector });
    }
  }

  private projectPaths(path: string): string[] {
    return [path, ...worktreesOf(this.projectsStore.projects(), path).map((worktree) => worktree.path)];
  }

  private async move(path: string, index: number): Promise<void> {
    if (this.allRows()[index]?.path !== path) {
      this.report(await this.projectsStore.moveProject(path, index));
    }
  }

  private report(saved: boolean): void {
    this.saveFailed.set(!saved);
  }

  private focusNewWorktree(): void {
    if (this.projectsStore.activeProject()?.activeTab) {
      this.focusActiveTab();
    } else {
      this.element.querySelector<HTMLElement>('.project-list__card--selected')?.focus();
    }
  }

  private focusProject(index: number): void {
    const names = this.element.querySelectorAll<HTMLElement>('.project-list__title');
    names[Math.min(index, names.length - 1)]?.focus();
  }
}
