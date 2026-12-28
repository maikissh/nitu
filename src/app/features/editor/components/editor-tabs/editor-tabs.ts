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
import { dropIndex } from '../../../../data/projects/workspace/drop-index';
import { activeFile } from '../../../../data/projects/workspace/tabs';
import { MAX_ZONES, activeZone, zonesOf } from '../../../../data/projects/workspace/zones';
import { ContextMenu, MenuItem } from '../../../../shared/context-menu/context-menu';
import { Button } from '../../../../shared/button/button';
import { DRAG_THRESHOLD } from '../../../../shared/drag/drag-threshold';
import { Icon } from '../../../../shared/icon/icon';
import { belongsToTerminal, shortcutFor, systemFor } from '../../../../shared/shortcuts/shortcuts';
import { DocumentSaving } from '../../logic/documents/document-saving';
import { editorPanelId, editorTabId } from '../../logic/tabs/editor-panel-ids';
import { ProjectErrors } from '../../../errors/logic/project-errors';
import { NewTabMenu } from '../../../terminals/components/new-tab-menu/new-tab-menu';
import { AgentStatusMark } from '../../../terminals/components/agent-status-mark/agent-status-mark';
import { QuickCommands } from '../../../terminals/components/quick-commands/quick-commands';
import { AgentStates } from '../../../terminals/logic/agent-states';
import { TerminalSessions } from '../../../terminals/logic/terminal-sessions';
import { TabClosing } from '../../logic/tabs/tab-closing';
import { TabDrag, TabDrop, splitEdge } from '../../logic/tabs/tab-drag';
import { tabKeyTarget } from './editor-tabs-keys';
import { tabItems } from './editor-tabs-labels';

const SPLIT_ITEMS: readonly MenuItem[] = [
  { id: 'right', label: 'Dividir a la derecha', icon: 'columns' },
  { id: 'down', label: 'Dividir abajo', icon: 'rows' },
];

const MOVE_ITEM: MenuItem = { id: 'next', label: 'Mover a la zona siguiente', icon: 'arrow-right' };

interface ZoneMenu {
  x: number;
  y: number;
  key: string;
  items: readonly MenuItem[];
}

@Component({
  selector: 'nt-editor-tabs',
  imports: [AgentStatusMark, Button, ContextMenu, Icon, NewTabMenu, QuickCommands],
  templateUrl: './editor-tabs.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'editor-tabs',
    '[class.editor-tabs--background]': '!active()',
    '[class.editor-tabs--drop]': 'receiving()',
    '[attr.data-zone-bar]': 'zone()',
    '[attr.data-active-zone]': "active() ? '' : null",
  },
})
export class EditorTabs {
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

  readonly zone = input.required<string>();
  readonly agentSettingsChosen = output<void>();
  readonly fileCreated = output<void>();

  protected readonly asides = [
    { direction: 'right', icon: 'columns', label: 'Nueva terminal a la derecha' },
    { direction: 'down', icon: 'rows', label: 'Nueva terminal debajo' },
  ] as const;
  protected readonly menu = signal<{ x: number; y: number } | null>(null);
  protected readonly zoneMenu = signal<ZoneMenu | null>(null);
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
  protected readonly tabs = computed(() => {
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
  protected readonly receiving = computed(() => this.drag.dragged()?.drop?.zone === this.zone());
  protected readonly draggedKey = computed(() => this.drag.dragged()?.key ?? null);
  protected readonly dropMark = computed(() => {
    const dragged = this.drag.dragged();
    if (!dragged?.drop || dragged.drop.split || dragged.drop.zone !== this.zone()) {
      return null;
    }
    const others = this.tabs().filter((tab) => tab.key !== dragged.key);
    const next = others[dragged.drop.index];
    return next ? { key: next.key, after: false } : { key: others.at(-1)?.key, after: true };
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
    const bar = document
      .elementFromPoint(event.clientX, event.clientY)
      ?.closest<HTMLElement>('[data-zone-bar]');
    if (!bar) {
      this.drag.move(press.key, this.bodyDrop(press.key, event));
      return;
    }
    const middles = [...bar.querySelectorAll<HTMLElement>('.editor-tabs__item')]
      .filter((item) => item.dataset['key'] !== press.key)
      .map((item) => item.getBoundingClientRect())
      .map((box) => box.left + box.width / 2);
    this.drag.move(press.key, {
      zone: bar.dataset['zoneBar']!,
      index: dropIndex(middles, event.clientX),
    });
  }

  protected async endPress(): Promise<void> {
    const dragged = this.press && this.drag.dragged();
    this.cancelPress();
    const project = this.store.activeProject();
    if (project && dragged?.drop) {
      const { zone, index, split } = dragged.drop;
      const saved = split
        ? await this.store.splitWithTab(project.path, zone, split, crypto.randomUUID(), dragged.key)
        : await this.store.moveTab(project.path, dragged.key, zone, index);
      this.saveFailed.set(!saved);
    }
  }

  protected cancelPress(): void {
    if (this.press) {
      this.press = null;
      this.drag.end();
    }
  }

  private bodyDrop(key: string, event: PointerEvent): TabDrop | null {
    const body = document
      .elementFromPoint(event.clientX, event.clientY)
      ?.closest<HTMLElement>('[data-zone-body]');
    const zone = this.zones().find((each) => each.id === body?.dataset['zoneBody']);
    if (!body || !zone) {
      return null;
    }
    const source = this.zones().find((each) => each.tabs.includes(key));
    const emptied = source?.tabs.length === 1;
    const split = splitEdge(body.getBoundingClientRect(), event.clientX, event.clientY);
    const index = zone.tabs.filter((tab) => tab !== key).length;
    if (split && !(source === zone && emptied) && (emptied || !this.full())) {
      return { zone: zone.id, index, split };
    }
    return source === zone ? null : { zone: zone.id, index };
  }

  protected openTabMenu(event: Event, key: string): void {
    event.preventDefault();
    const tab = event.currentTarget as HTMLElement;
    const { left, bottom } = tab.getBoundingClientRect();
    const at = event instanceof MouseEvent && event.clientX ? event : null;
    const items = [
      ...(this.zones().length > 1 ? [MOVE_ITEM] : []),
      ...(this.full() ? [] : SPLIT_ITEMS),
    ];
    this.zoneMenu.set({ x: at?.clientX ?? left, y: at?.clientY ?? bottom, key, items });
  }

  protected chooseInZoneMenu(action: string): void {
    const menu = this.zoneMenu();
    this.zoneMenu.set(null);
    if (menu) {
      afterNextRender(() => void this.runZoneAction(action, menu.key), { injector: this.injector });
    }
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
      this.saveFailed.set(!(await this.closing.request(project.path, path)));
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
    if (event.key === 'Delete') {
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
    const press = shortcutFor(event, this.system);
    if (
      (press?.id !== 'save' &&
        press?.id !== 'new-terminal' &&
        press?.id !== 'close-tab' &&
        press?.id !== 'go-to-tab') ||
      belongsToTerminal(event, this.system) ||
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
