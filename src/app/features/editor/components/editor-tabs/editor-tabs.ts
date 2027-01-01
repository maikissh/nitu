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

import { DraftsStore } from '../../../../data/store/drafts-store';
import { ProjectsStore } from '../../../../data/store/projects-store';
import { SettingsStore } from '../../../../data/store/settings-store';
import { TabsStore } from '../../../../data/store/tabs-store';
import { SplitDirection } from '../../../../data/models';
import { MAX_TAB_NAME, activeFile } from '../../../../data/projects/workspace/tabs';
import { MAX_ZONES, activeZone, zonesOf } from '../../../../data/projects/workspace/zones';
import { ContextMenu, MenuItem } from '../../../../shared/context-menu/context-menu';
import { Button } from '../../../../shared/button/button';
import { Icon } from '../../../../shared/icon/icon';
import { systemFor } from '../../../../data/values/system/system';
import { texts } from '../../../../texts/texts';
import { DocumentSaving } from '../../logic/documents/disk/document-saving';
import { EditorTabsPress } from './drag/editor-tabs-press';
import { tabsShortcutFor } from './actions/editor-tabs-shortcut';
import { editorPanelId } from '../../logic/tabs/editor-panel-ids';
import { ProjectErrors } from '../../../errors/logic/project/project-errors';
import { NewTabMenu } from '../../../terminals/components/new-tab-menu/new-tab-menu';
import { AgentStatusMark } from '../../../terminals/components/agent-status-mark/agent-status-mark';
import { QuickCommands } from '../../../terminals/components/quick-commands/quick-commands';
import { AgentStates } from '../../../terminals/logic/agents/agent-states';
import { TerminalSessions } from '../../../terminals/logic/sessions/terminal-sessions';
import { TabClosing } from '../../logic/tabs/tab-closing';
import { TabDrag, tabShift, zoneGap } from '../../logic/tabs/tab-drag';
import { tabKeyTarget } from './editor-tabs-keys';
import { tabMenuItems } from './editor-tabs-menu';

interface ZoneMenu {
  x: number;
  y: number;
  key: string;
  tab: { terminal: boolean; pinned: boolean } | undefined;
  zones: number;
  full: boolean;
}

import { listTabs } from './editor-tabs-listed';
import { EditorTabsRename } from './actions/editor-tabs-rename';
import { moveTabByMenu } from './actions/editor-tabs-zone-move';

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
  private readonly projectsStore = inject(ProjectsStore);
  private readonly draftsStore = inject(DraftsStore);
  private readonly tabsStore = inject(TabsStore);
  private readonly settingsStore = inject(SettingsStore);
  private readonly errors = inject(ProjectErrors);
  private readonly closing = inject(TabClosing);
  private readonly saving = inject(DocumentSaving);
  private readonly sessions = inject(TerminalSessions);
  private readonly states = inject(AgentStates);
  private readonly injector = inject(EnvironmentInjector);
  private readonly drag = inject(TabDrag);
  private readonly list = viewChild.required<ElementRef<HTMLElement>>('list');
  private readonly system = systemFor(navigator.userAgent);

  private readonly press = new EditorTabsPress(this.drag, this.projectsStore, this.tabsStore, {
    zone: () => this.zone(),
    zones: () => this.zones(),
    full: () => this.full(),
    list: () => this.list().nativeElement,
    listed: () => this.listed(),
    saved: (saved) => this.saveFailed.set(!saved),
  });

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
  private readonly rename = new EditorTabsRename(
    this.projectsStore,
    this.tabsStore,
    this.injector,
    {
      list: () => this.list().nativeElement,
      focusTab: (selector) => this.focusTab(selector),
      saved: (saved) => this.saveFailed.set(!saved),
    },
  );
  protected readonly renaming = this.rename.renaming;
  protected readonly menu = signal<{ x: number; y: number } | null>(null);
  protected readonly zoneMenu = signal<ZoneMenu | null>(null);
  protected readonly zoneMenuItems = computed<MenuItem[]>(() => {
    const menu = this.zoneMenu();
    return menu ? tabMenuItems(menu.tab, menu.zones, menu.full) : [];
  });
  protected readonly hasProject = computed(() => this.projectsStore.activeProject() !== null);
  protected readonly panelId = computed(() => editorPanelId(this.zone()));
  protected readonly saveFailed = signal(false);
  protected readonly fileFailure = this.saving.failure;
  private readonly zones = computed(() => {
    const project = this.projectsStore.activeProject();
    return project ? zonesOf(project) : [];
  });
  protected readonly active = computed(() => {
    const project = this.projectsStore.activeProject();
    return !project || activeZone(project).id === this.zone();
  });
  protected readonly full = computed(() => this.zones().length >= MAX_ZONES);
  private readonly listed = computed(() => {
    const project = this.projectsStore.activeProject();
    const zone = this.zones().find((each) => each.id === this.zone());
    if (!project || !zone) {
      return [];
    }
    return listTabs({
      project,
      zone,
      shell: this.sessions.shell(),
      typedAgents: this.sessions.typedAgents(),
      statusOf: (key) => this.states.statusOf(key),
      hasDraft: (key) => this.draftsStore.hasDraft(project.path, key),
      marks: this.errors.marks(),
    });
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
      const project = this.projectsStore.activeProject();
      return JSON.stringify([project?.path, project?.tabs, project?.activeTab]);
    });
    afterRenderEffect(() => {
      shown();
      untracked(() => this.revealActive());
    });

    const destroyRef = inject(DestroyRef);
    destroyRef.onDestroy(() => this.press.cancelPress());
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
    if (this.press.dragged && event.detail > 0) {
      this.press.dragged = false;
      return;
    }
    void this.choose(key);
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

  protected startPress(event: PointerEvent, key: string): void {
    this.press.startPress(event, key);
  }

  protected movePress(event: PointerEvent): void {
    this.press.movePress(event);
  }

  protected endPress(): Promise<void> {
    return this.press.endPress();
  }

  protected cancelPress(): void {
    this.press.cancelPress();
  }

  protected chooseInZoneMenu(action: string): void {
    const menu = this.zoneMenu();
    this.zoneMenu.set(null);
    if (menu) {
      afterNextRender(() => void this.runZoneAction(action, menu.key), { injector: this.injector });
    }
  }

  protected onRenameKeydown(event: KeyboardEvent, key: string, current: string): void {
    this.rename.onRenameKeydown(event, key, current);
  }

  protected finishRename(key: string, value: string, current: string): Promise<void> {
    return this.rename.finishRename(key, value, current);
  }

  protected async unpin(key: string): Promise<void> {
    await this.pin(key, false);
  }

  private async pin(key: string, pinned: boolean): Promise<void> {
    const project = this.projectsStore.activeProject();
    if (project) {
      this.saveFailed.set(!(await this.tabsStore.setTabPinned(project.path, key, pinned)));
    }
  }

  protected choose(key: string): Promise<void> {
    if (this.tabs().some((tab) => tab.terminal && tab.key === key)) {
      this.sessions.focus(key);
    }
    return this.activate(key);
  }

  protected async openTerminal(): Promise<void> {
    const project = this.projectsStore.activeProject();
    if (project) {
      this.saveFailed.set(!(await this.sessions.openShell(project.path)));
    }
  }

  protected async openTerminalAside(direction: SplitDirection): Promise<void> {
    const project = this.projectsStore.activeProject();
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
    const project = this.projectsStore.activeProject();
    if (project) {
      this.saveFailed.set(!(await this.tabsStore.activateTab(project.path, path)));
    }
  }

  protected async close(path: string): Promise<void> {
    const project = this.projectsStore.activeProject();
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
    const project = this.projectsStore.activeProject();
    if (!project) {
      return;
    }
    if (action === 'rename') {
      this.rename.startRename(key);
      return;
    }
    if (action === 'pin' || action === 'unpin') {
      await this.pin(key, action === 'pin');
      this.focusTab(`[data-key="${CSS.escape(key)}"] [role="tab"]`);
      return;
    }
    const saved = await moveTabByMenu(
      { tabs: this.tabsStore, sessions: this.sessions },
      project,
      this.zones(),
      this.zone(),
      key,
      action,
    );
    this.saveFailed.set(!saved);
    this.focusTab(`[data-key="${CSS.escape(key)}"] [role="tab"]`);
  }

  private focusTab(selector: string): void {
    afterNextRender(() => document.querySelector<HTMLElement>(selector)?.focus(), {
      injector: this.injector,
    });
  }

  private onShortcut(event: KeyboardEvent): void {
    if (event.key === 'Escape' && this.press.pressing && this.drag.dragged()) {
      event.preventDefault();
      event.stopImmediatePropagation();
      this.press.cancelPress();
      return;
    }
    const press = tabsShortcutFor(event, this.settingsStore.shortcuts(), this.system);
    if (!press || !this.active()) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    const project = this.projectsStore.activeProject();
    if (!project || document.querySelector('dialog[open]')) {
      return;
    }
    if (press.kind === 'new-terminal') {
      if (!event.repeat) {
        void this.openTerminal();
      }
      return;
    }
    if (!project.activeTab) {
      return;
    }
    if (press.kind === 'save') {
      const path = activeFile(project);
      if (path !== null && !event.repeat) {
        void this.saving.save(project.path, path);
      }
    } else if (press.kind === 'go-to-tab') {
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
