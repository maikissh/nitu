import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  EnvironmentInjector,
  afterNextRender,
  afterRenderEffect,
  computed,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';

import { DataStore } from '../../../../data/data-store';
import { SplitDirection } from '../../../../data/models';
import { errorCountAt, hasOnlyWarnings } from '../../../../data/files/language/type-errors';
import { MAX_TAB_NAME, activeFile, isTerminalTab, tabKey } from '../../../../data/projects/workspace/tabs';
import { MAX_ZONES, activeZone, zonesOf } from '../../../../data/projects/workspace/zones';
import { ContextMenu, MenuItem } from '../../../../shared/context-menu/context-menu';
import { Button } from '../../../../shared/button/button';
import { DRAG_THRESHOLD } from '../../../../shared/drag/drag-threshold';
import { Icon } from '../../../../shared/icon/icon';
import { systemFor } from '../../../../data/values/system/system';
import { belongsToTerminal, shortcutFor } from '../../../../shared/shortcuts/shortcuts';
import { texts } from '../../../../texts/texts';
import { DocumentSaving } from '../../logic/documents/disk/document-saving';
import { editorPanelId, editorTabId } from '../../logic/tabs/editor-panel-ids';
import { ProjectErrors } from '../../../errors/logic/project/project-errors';
import { NewTabMenu } from '../../../terminals/components/new-tab-menu/new-tab-menu';
import { AgentStatusMark } from '../../../terminals/components/agent-status-mark/agent-status-mark';
import { QuickCommands } from '../../../terminals/components/quick-commands/quick-commands';
import { AgentStates } from '../../../terminals/logic/agents/agent-states';
import { TerminalSessions } from '../../../terminals/logic/sessions/terminal-sessions';
import { TabClosing } from '../../logic/tabs/tab-closing';
import { TabDrag, tabShift, zoneGap, edgeScroll } from '../../logic/tabs/tab-drag';
import { allowedDrop, barDrop, bodyDrop } from '../../logic/tabs/tab-drop';
import { tabKeyTarget } from './editor-tabs-keys';
import { tabItems } from './editor-tabs-labels';
import { tabMenuItems } from './editor-tabs-menu';

interface ZoneMenu {
  x: number;
  y: number;
  key: string;
  tab: { terminal: boolean; pinned: boolean } | undefined;
  zones: number;
  full: boolean;
}

@Component({
  selector: 'nt-editor-tabs',
  imports: [AgentStatusMark, Button, ContextMenu, Icon, NewTabMenu, QuickCommands],
  templateUrl: './editor-tabs.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'editor-tabs',
    '[class.editor-tabs--background]': '!active()',
    '[class.editor-tabs--sorting]': 'sorting()',
    '[attr.data-zone-bar]': 'zone()',
    '[attr.data-active-zone]': "active() ? '' : null",
  },
})
export class EditorTabs {
  protected readonly texts = texts;
  private readonly store = inject(DataStore);
  private readonly errors = inject(ProjectErrors);
  private readonly closing = inject(TabClosing);
  private readonly saving = inject(DocumentSaving);
  private readonly sessions = inject(TerminalSessions);
  private readonly states = inject(AgentStates);
  private readonly injector = inject(EnvironmentInjector);
  private readonly drag = inject(TabDrag);
  private readonly list = viewChild.required<ElementRef<HTMLElement>>('list');
  private readonly system = systemFor(navigator.userAgent);

  private press: { key: string; x: number; y: number } | null = null;
  private dragged = false;
  private scrollFrame: number | undefined;

  readonly zone = input.required<string>();
  readonly agentSettingsChosen = output<void>();
  readonly fileCreated = output<void>();

  protected readonly asides = computed(() => {
    const { terminalRight, terminalDown } = texts().editor.tabs;
    return [
      { direction: 'right', icon: 'columns', label: terminalRight },
      { direction: 'down', icon: 'rows', label: terminalDown },
    ] as const;
  });
  protected readonly maxName = MAX_TAB_NAME;
  protected readonly renaming = signal<string | null>(null);
  protected readonly menu = signal<{ x: number; y: number } | null>(null);
  protected readonly zoneMenu = signal<ZoneMenu | null>(null);
  protected readonly zoneMenuItems = computed<MenuItem[]>(() => {
    const menu = this.zoneMenu();
    return menu ? tabMenuItems(menu.tab, menu.zones, menu.full) : [];
  });
  protected readonly hasProject = computed(() => this.store.activeProject() !== null);
  protected readonly panelId = computed(() => editorPanelId(this.zone()));
  protected readonly saveFailed = signal(false);
  protected readonly fileFailure = this.saving.failure;
  private readonly zones = computed(() => {
    const project = this.store.activeProject();
    return project ? zonesOf(project) : [];
  });
  protected readonly active = computed(() => {
    const project = this.store.activeProject();
    return !project || activeZone(project).id === this.zone();
  });
  protected readonly full = computed(() => this.zones().length >= MAX_ZONES);
  private readonly listed = computed(() => {
    const project = this.store.activeProject();
    const zone = this.zones().find((each) => each.id === this.zone());
    if (!project || !zone) {
      return [];
    }
    const items = new Map(
      tabItems(project.tabs, this.sessions.shell(), this.sessions.typedAgents()).map((item) => [item.key, item]),
    );
    return zone.tabs.map((key, index) => ({
      ...items.get(key)!,
      id: editorTabId(zone.id, index),
      status: this.states.statusOf(key),
      active: key === zone.active,
      unsaved:
        !items.get(key)!.terminal &&
        !items.get(key)!.diff &&
        this.store.hasDraft(project.path, key),
      failing:
        !items.get(key)!.terminal &&
        !items.get(key)!.diff &&
        errorCountAt(this.errors.marks(), key) > 0,
      warned:
        !items.get(key)!.terminal &&
        !items.get(key)!.diff &&
        hasOnlyWarnings(this.errors.marks(), key),
    }));
  });
  protected readonly sorting = computed(() => this.drag.dragged() !== null);
  protected readonly hiddenKey = computed(
    () => this.drag.dragged()?.key ?? this.drag.landing(),
  );
  protected readonly room = computed(() => {
    const dragged = this.drag.dragged();
    const receiving = dragged && dragged.from !== this.zone() && zoneGap(dragged, this.zone()) !== null;
    return receiving ? dragged.room : 0;
  });
  protected readonly tabs = computed(() => {
    const tabs = this.listed();
    const dragged = this.drag.dragged();
    if (!dragged) {
      return tabs.map((tab) => ({ ...tab, shift: 0 }));
    }
    const gap = zoneGap(dragged, this.zone());
    const left = dragged.from === this.zone() ? dragged.fromIndex : null;
    let position = 0;
    return tabs.map((tab) => ({
      ...tab,
      shift: tab.key === dragged.key ? 0 : tabShift(position++, gap, left) * dragged.room,
    }));
  });

  constructor() {
    const shown = computed(() => {
      const project = this.store.activeProject();
      return JSON.stringify([project?.path, project?.tabs, project?.activeTab]);
    });
    afterRenderEffect(() => {
      shown();
      untracked(() => this.revealActive());
    });

    const destroyRef = inject(DestroyRef);
    destroyRef.onDestroy(() => this.cancelPress());
    const onShortcut = (event: KeyboardEvent) => this.onShortcut(event);
    window.addEventListener('keydown', onShortcut, { capture: true });
    destroyRef.onDestroy(() =>
      window.removeEventListener('keydown', onShortcut, { capture: true }),
    );
    afterNextRender(() => {
      const observer = new ResizeObserver(() => this.revealActive());
      observer.observe(this.list().nativeElement);
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }

  protected onClick(event: MouseEvent, key: string): void {
    if (this.dragged && event.detail > 0) {
      this.dragged = false;
      return;
    }
    void this.choose(key);
  }

  protected startPress(event: PointerEvent, key: string): void {
    this.dragged = false;
    if (event.button !== 0) {
      return;
    }
    this.press = { key, x: event.clientX, y: event.clientY };
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  }

  protected movePress(event: PointerEvent): void {
    const press = this.press;
    const far =
      !!press && Math.hypot(event.clientX - press.x, event.clientY - press.y) >= DRAG_THRESHOLD;
    if (!press || (!this.drag.dragged() && !far)) {
      return;
    }
    this.dragged = true;
    if (!this.drag.dragged()) {
      this.lift(event.currentTarget as HTMLElement, press);
    }
    this.dragOver(press.key, event.clientX, event.clientY);
  }

  private dragOver(key: string, x: number, y: number): void {
    this.stopScrolling();
    const ghost = this.drag.follow(x, y);
    const bar = document
      .elementsFromPoint(x, y)
      .find((each) => !each.closest('.editor-tabs__item--dragged'))
      ?.closest<HTMLElement>('[data-zone-bar]');
    const zones = this.zones();
    const drop = bar
      ? barDrop(bar, this.drag.dragged()!, ghost)
      : bodyDrop(zones, key, x, y, this.full());
    this.drag.move(drop && allowedDrop(this.store.activeProject()!, key, drop));
    if (bar) {
      this.scrollNear(bar, key, x, y);
    }
  }

  private scrollNear(bar: HTMLElement, key: string, x: number, y: number): void {
    const list = bar.querySelector<HTMLElement>('.editor-tabs__list')!;
    const before = list.scrollLeft;
    list.scrollLeft += edgeScroll(list.getBoundingClientRect(), x);
    if (list.scrollLeft !== before) {
      this.scrollFrame = requestAnimationFrame(() => this.dragOver(key, x, y));
    }
  }

  private stopScrolling(): void {
    if (this.scrollFrame !== undefined) {
      cancelAnimationFrame(this.scrollFrame);
      this.scrollFrame = undefined;
    }
  }

  protected async endPress(): Promise<void> {
    this.stopScrolling();
    const dragged = this.press && this.drag.dragged();
    this.press = null;
    if (!dragged) {
      return;
    }
    const project = this.store.activeProject();
    if (!project || !dragged.drop) {
      await this.drag.back();
      return;
    }
    const { zone, index, split } = dragged.drop;
    const saved = split
      ? await this.store.splitWithTab(project.path, zone, split, crypto.randomUUID(), dragged.key)
      : await this.store.moveTab(project.path, dragged.key, zone, index);
    this.saveFailed.set(!saved);
    this.drag.settle(dragged);
  }

  protected cancelPress(): void {
    this.stopScrolling();
    if (this.press) {
      this.press = null;
      void this.drag.back();
    }
  }

  private lift(tab: HTMLElement, press: { key: string; x: number; y: number }): void {
    const item = tab.closest<HTMLElement>('.editor-tabs__item')!;
    const gap = parseFloat(getComputedStyle(this.list().nativeElement).columnGap) || 0;
    const fromIndex = this.listed().findIndex((each) => each.key === press.key);
    const room = item.offsetWidth + gap;
    this.drag.lift(item, { key: press.key, from: this.zone(), fromIndex, room }, press.x, press.y);
  }

  protected openTabMenu(event: Event, key: string): void {
    event.preventDefault();
    const tab = event.currentTarget as HTMLElement;
    const { left, bottom } = tab.getBoundingClientRect();
    const at = event instanceof MouseEvent && event.clientX ? event : null;
    const chosen = this.listed().find((each) => each.key === key);
    this.zoneMenu.set({
      x: at?.clientX ?? left,
      y: at?.clientY ?? bottom,
      key,
      tab: chosen,
      zones: this.zones().length,
      full: this.full(),
    });
  }

  protected chooseInZoneMenu(action: string): void {
    const menu = this.zoneMenu();
    this.zoneMenu.set(null);
    if (menu) {
      afterNextRender(() => void this.runZoneAction(action, menu.key), { injector: this.injector });
    }
  }

  protected onRenameKeydown(event: KeyboardEvent, key: string, current: string): void {
    event.stopPropagation();
    if (event.key !== 'Enter' && event.key !== 'Escape') {
      return;
    }
    event.preventDefault();
    if (event.key === 'Enter') {
      void this.finishRename(key, (event.target as HTMLInputElement).value, current);
    } else {
      this.renaming.set(null);
    }
    this.focusTab(`[data-key="${CSS.escape(key)}"] [role="tab"]`);
  }

  protected async finishRename(key: string, value: string, current: string): Promise<void> {
    const project = this.store.activeProject();
    if (this.renaming() !== key) {
      return;
    }
    this.renaming.set(null);
    const tab = project?.tabs.find((each) => tabKey(each) === key);
    if (!project || !tab || !isTerminalTab(tab)) {
      return;
    }
    const chosen = value.trim();
    if (chosen !== current && chosen !== (tab.name ?? '')) {
      this.saveFailed.set(!(await this.store.renameTab(project.path, key, chosen)));
    }
  }

  protected async unpin(key: string): Promise<void> {
    await this.pin(key, false);
  }

  private async pin(key: string, pinned: boolean): Promise<void> {
    const project = this.store.activeProject();
    if (project) {
      this.saveFailed.set(!(await this.store.setTabPinned(project.path, key, pinned)));
    }
  }

  private startRename(key: string): void {
    this.renaming.set(key);
    afterNextRender(
      () => this.list().nativeElement.querySelector<HTMLInputElement>('.editor-tabs__name')?.select(),
      { injector: this.injector },
    );
  }

  protected choose(key: string): Promise<void> {
    if (this.tabs().some((tab) => tab.terminal && tab.key === key)) {
      this.sessions.focus(key);
    }
    return this.activate(key);
  }

  protected async openTerminal(): Promise<void> {
    const project = this.store.activeProject();
    if (project) {
      this.saveFailed.set(!(await this.sessions.openShell(project.path)));
    }
  }

  protected async openTerminalAside(direction: SplitDirection): Promise<void> {
    const project = this.store.activeProject();
    if (project) {
      const opened = this.tabs().length
        ? this.sessions.splitShell(project.path, this.zone(), direction)
        : this.sessions.openShell(project.path);
      this.saveFailed.set(!(await opened));
    }
  }

  protected toggleMenu(event: Event): void {
    const { left, bottom } = (event.currentTarget as HTMLElement).getBoundingClientRect();
    this.menu.update((menu) => (menu ? null : { x: left, y: bottom }));
  }

  protected async activate(path: string): Promise<void> {
    const project = this.store.activeProject();
    if (project) {
      this.saveFailed.set(!(await this.store.activateTab(project.path, path)));
    }
  }

  protected async close(path: string): Promise<void> {
    const project = this.store.activeProject();
    if (project) {
      const name = this.listed().find((tab) => tab.key === path)?.name;
      this.saveFailed.set(!(await this.closing.request(project.path, path, name)));
    }
  }

  protected onAuxClick(event: MouseEvent, path: string): void {
    if (event.button === 1) {
      event.preventDefault();
      this.close(path);
    }
  }

  protected onKeydown(event: KeyboardEvent, index: number): void {
    if (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey)) {
      this.openTabMenu(event, this.tabs()[index].key);
      return;
    }
    if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) {
      return;
    }
    const tabs = this.tabs();
    if (event.key === 'Delete' || (event.key === 'Backspace' && this.system === 'macos')) {
      event.preventDefault();
      void this.closeAndKeepFocus(tabs[index].key);
      return;
    }
    const target = tabKeyTarget(tabs.length, index, event.key);
    if (target === null) {
      return;
    }
    event.preventDefault();
    this.tabButtons()[target].focus();
    void this.activate(tabs[target].key);
  }

  protected onWheel(event: WheelEvent): void {
    const list = this.list().nativeElement;
    if (event.deltaY && !event.shiftKey && list.scrollWidth > list.clientWidth) {
      event.preventDefault();
      list.scrollLeft += event.deltaY;
    }
  }

  private async runZoneAction(action: string, key: string): Promise<void> {
    const project = this.store.activeProject();
    if (!project) {
      return;
    }
    if (action === 'rename') {
      this.startRename(key);
      return;
    }
    if (action === 'pin' || action === 'unpin') {
      await this.pin(key, action === 'pin');
      this.focusTab(`[data-key="${CSS.escape(key)}"] [role="tab"]`);
      return;
    }
    const zones = this.zones();
    const at = zones.findIndex((zone) => zone.id === this.zone());
    let saved: boolean;
    if (action === 'next') {
      const next = zones[(at + 1) % zones.length];
      saved = await this.store.moveTab(project.path, key, next.id, next.tabs.length);
    } else {
      const direction = action as SplitDirection;
      saved =
        zones[at].tabs.length > 1
          ? await this.store.splitWithTab(project.path, this.zone(), direction, crypto.randomUUID(), key)
          : await this.sessions.splitShell(project.path, this.zone(), direction);
    }
    this.saveFailed.set(!saved);
    this.focusTab(`[data-key="${CSS.escape(key)}"] [role="tab"]`);
  }

  private focusTab(selector: string): void {
    afterNextRender(() => document.querySelector<HTMLElement>(selector)?.focus(), {
      injector: this.injector,
    });
  }

  private onShortcut(event: KeyboardEvent): void {
    if (event.key === 'Escape' && this.press && this.drag.dragged()) {
      event.preventDefault();
      event.stopImmediatePropagation();
      this.cancelPress();
      return;
    }
    const press = shortcutFor(event, this.store.shortcuts(), this.system);
    if (
      (press?.id !== 'save' &&
        press?.id !== 'new-terminal' &&
        press?.id !== 'close-tab' &&
        press?.id !== 'go-to-tab') ||
      belongsToTerminal(event, this.store.shortcuts(), this.system) ||
      !this.active()
    ) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    const project = this.store.activeProject();
    if (!project || document.querySelector('dialog[open]')) {
      return;
    }
    if (press.id === 'new-terminal') {
      if (!event.repeat) {
        void this.openTerminal();
      }
      return;
    }
    if (!project.activeTab) {
      return;
    }
    if (press.id === 'save') {
      const path = activeFile(project);
      if (path !== null && !event.repeat) {
        void this.saving.save(project.path, path);
      }
    } else if (press.number !== null) {
      const tab = this.tabs()[press.number - 1];
      if (tab) {
        if (this.hasFocus()) {
          void this.activate(tab.key);
          this.tabButtons()[press.number - 1].focus();
        } else {
          void this.choose(tab.key);
        }
      }
    } else if (!event.repeat) {
      if (this.hasFocus()) {
        void this.closeAndKeepFocus(project.activeTab);
      } else {
        void this.close(project.activeTab);
      }
    }
  }

  private async closeAndKeepFocus(path: string): Promise<void> {
    await this.close(path);
    this.focusTab('[data-active-zone] [role="tab"][tabindex="0"]');
  }

  private hasFocus(): boolean {
    return this.list().nativeElement.contains(document.activeElement);
  }

  private tabButtons(): HTMLElement[] {
    return [...this.list().nativeElement.querySelectorAll<HTMLElement>('[role="tab"]')];
  }

  private revealActive(): void {
    this.list()
      .nativeElement.querySelector('.editor-tabs__item--active')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
}
