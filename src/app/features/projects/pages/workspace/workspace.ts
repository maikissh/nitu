import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';

import { ProjectsStore } from '../../../../data/store/projects-store';
import { SettingsStore } from '../../../../data/store/settings-store';
import { PanelSide, System } from '../../../../data/models';
import { formatBadgeCount } from '../../../../data/values/text/badge-counts';
import { MAX_PANEL_WIDTH, MIN_PANEL_WIDTH } from '../../../../data/projects/workspace/panel-widths';
import { systemFor } from '../../../../data/values/system/system';
import { isCommandKeyHeld } from '../../../../data/values/shortcuts/command-key';
import { belongsToTerminal, shortcutFor } from '../../../../shared/shortcuts/shortcuts';
import { Button } from '../../../../shared/button/button';
import { Icon } from '../../../../shared/icon/icon';
import { ResizeHandle } from '../../../../shared/resize-handle/resize-handle';
import { ChangesList } from '../../../changes/components/changes-list/changes-list';
import { ProjectChanges } from '../../../changes/logic/project-changes';
import { EditorQuestions } from '../../../editor/components/editor-questions/editor-questions';
import { FileSearch } from '../../../files/components/file-search/file-search';
import { FileTree } from '../../../files/components/file-tree/file-tree';
import { FileMoving } from '../../../files/logic/file-moving';
import { TabClosing } from '../../../editor/logic/tabs/tab-closing';
import { AgentSending } from '../../../terminals/logic/agents/agent-sending';
import { SettingsDialog, SettingsSection } from '../../../settings/components/settings-dialog/settings-dialog';
import { ErrorsList } from '../../../errors/components/errors-list/errors-list';
import { ProjectErrors } from '../../../errors/logic/project/project-errors';
import { IssuesList } from '../../../issues/components/issues-list/issues-list';
import { ProjectIssues } from '../../../issues/logic/project-issues';
import { PanelView, PanelViewName } from '../../logic/navigation/panel-view';
import { ProjectWorktrees } from '../../logic/worktrees/project-worktrees';
import { ProjectList } from '../../components/project-list/project-list';
import { ZoneGrid } from '../../components/zone-grid/zone-grid';
import { texts } from '../../../../texts/texts';

function isEditorFind(event: KeyboardEvent, system: System): boolean {
  return (
    isCommandKeyHeld(event, system) &&
    !event.altKey &&
    !event.shiftKey &&
    event.key.toLowerCase() === 'f'
  );
}

@Component({
  imports: [
    Button,
    ChangesList,
    EditorQuestions,
    ErrorsList,
    FileSearch,
    FileTree,
    Icon,
    IssuesList,
    ProjectList,
    ResizeHandle,
    SettingsDialog,
    ZoneGrid,
  ],
  templateUrl: './workspace.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'l-page l-page--column l-page--fill l-page--padding-1',
    '(window:keydown)': 'onKeydown($event)',
  },
})
export class Workspace {
  protected readonly texts = texts;
  private readonly projectsStore = inject(ProjectsStore);
  private readonly settingsStore = inject(SettingsStore);

  private readonly changes = inject(ProjectChanges);
  private readonly errors = inject(ProjectErrors);
  private readonly issues = inject(ProjectIssues);
  protected readonly panel = inject(PanelView);
  protected readonly changeCount = computed(() => formatBadgeCount(this.changes.count()));
  protected readonly errorCount = computed(() => formatBadgeCount(this.errors.count()));
  protected readonly refreshing = computed(() => this.panel.view() === 'issues' && this.issues.loading());
  protected readonly panelTitle = computed(() => texts().projects.panels[this.panel.view()]);
  protected readonly sending = inject(AgentSending);
  protected readonly sendingNotice = this.sending.notice;
  protected readonly moving = inject(FileMoving);
  protected readonly minWidth = MIN_PANEL_WIDTH;
  protected readonly maxWidth = MAX_PANEL_WIDTH;
  protected readonly widths = linkedSignal(() => this.projectsStore.panelWidths());
  protected readonly hidden = computed(() => ({
    projects: this.projectsStore.hiddenPanels().includes('projects'),
    files: this.projectsStore.hiddenPanels().includes('files'),
  }));
  protected readonly saveFailed = signal(false);
  protected readonly settings = signal<SettingsSection | null>(null);
  protected readonly settingsProject = signal<string | null>(null);
  protected readonly projectRoot = computed(() => this.projectsStore.activeProject()?.path ?? null);
  protected readonly showingResults = linkedSignal({ source: this.projectRoot, computation: () => false });
  private readonly search = viewChild.required(FileSearch);
  private readonly injector = inject(Injector);
  private readonly tree = viewChild(FileTree);
  private readonly changesList = viewChild(ChangesList);
  private readonly errorsList = viewChild(ErrorsList);
  private readonly issuesList = viewChild(IssuesList);
  private readonly closing = inject(TabClosing);
  private readonly system = systemFor(navigator.userAgent);
  constructor() {
    const router = inject(Router);
    inject(ProjectWorktrees);
    effect(() => {
      if (this.closing.removedFiles() > 0) {
        untracked(() => void this.tree()?.refresh());
      }
    });
    effect(() => {
      if (this.projectsStore.projects().length === 0) {
        void router.navigateByUrl('/');
      }
    });
    const onShortcut = (event: KeyboardEvent) => void this.onPanelShortcut(event);
    window.addEventListener('keydown', onShortcut, { capture: true });
    inject(DestroyRef).onDestroy(() =>
      window.removeEventListener('keydown', onShortcut, { capture: true }),
    );
  }

  protected async refreshPanel(): Promise<void> {
    const refreshers: Record<PanelViewName, () => Promise<void> | undefined> = {
      files: () => this.tree()?.refresh(),
      changes: () => this.changes.refresh(),
      errors: () => this.errors.refresh(),
      issues: () => this.issues.load(),
    };
    await refreshers[this.panel.view()]();
  }

  private async onPanelShortcut(event: KeyboardEvent): Promise<void> {
    const id = shortcutFor(event, this.settingsStore.shortcuts(), this.system)?.id;
    if (id === 'filter-files' && !isEditorFind(event, this.system)) {
      await this.filterFiles(event);
      return;
    }
    if (id === 'open-settings') {
      this.openSettingsWith(event);
      return;
    }
    const views = { 'show-changes': 'changes', 'show-errors': 'errors', 'show-issues': 'issues' } as const;
    const view = id && id in views ? views[id as keyof typeof views] : null;
    if (
      view === null ||
      belongsToTerminal(event, this.settingsStore.shortcuts(), this.system) ||
      document.querySelector('dialog[open]')
    ) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    this.search().clear();
    this.panel.show(view);
    if (this.hidden().files) {
      await this.toggle('files');
    }
    afterNextRender(() => this.focusPanel(), { injector: this.injector });
  }

  private openSettingsWith(event: KeyboardEvent): void {
    event.preventDefault();
    event.stopPropagation();
    if (!document.querySelector('dialog[open]')) {
      this.openSettings('appearance');
    }
  }

  protected openSettings(section: SettingsSection, project: string | null = null): void {
    this.settingsProject.set(project);
    this.settings.set(section);
  }

  protected async onKeydown(event: KeyboardEvent): Promise<void> {
    if (
      !event.defaultPrevented &&
      isEditorFind(event, this.system) &&
      shortcutFor(event, this.settingsStore.shortcuts(), this.system)?.id === 'filter-files'
    ) {
      await this.filterFiles(event);
    }
  }

  private async filterFiles(event: KeyboardEvent): Promise<void> {
    if (
      belongsToTerminal(event, this.settingsStore.shortcuts(), this.system) ||
      document.querySelector('dialog[open]')
    ) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    if (this.hidden().files) {
      await this.toggle('files');
    }
    afterNextRender(() => this.search().focus(), { injector: this.injector });
  }

  protected async undoMove(): Promise<void> {
    this.focusPanel();
    await this.moving.undo();
  }

  private focusPanel(): void {
    const views = {
      files: this.tree(),
      changes: this.changesList(),
      errors: this.errorsList(),
      issues: this.issuesList(),
    };
    views[this.panel.view()]?.focus();
  }

  protected async toggle(side: PanelSide): Promise<void> {
    this.saveFailed.set(!(await this.projectsStore.togglePanel(side)));
  }

  protected onWidth(side: PanelSide, width: number): void {
    this.widths.update((widths) => ({ ...widths, [side]: width }));
  }

  protected async save(side: PanelSide, width: number): Promise<void> {
    const saved = await this.projectsStore.setPanelWidth(side, width);
    this.saveFailed.set(!saved);
    if (!saved) {
      this.widths.set(this.projectsStore.panelWidths());
    }
  }
}
