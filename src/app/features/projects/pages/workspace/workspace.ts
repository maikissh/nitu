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

import { AgentUsage } from '../../../terminals/components/agent-usage/agent-usage';
import { DataStore } from '../../../../data/data-store';
import { PanelSide } from '../../../../data/models';
import { formatChangeCount } from '../../../../data/files/git-changes';
import { MAX_PANEL_WIDTH, MIN_PANEL_WIDTH } from '../../../../data/projects/panel-widths';
import { belongsToTerminal, shortcutFor, systemFor } from '../../../../shared/shortcuts/shortcuts';
import { Button } from '../../../../shared/button/button';
import { Icon } from '../../../../shared/icon/icon';
import { ResizeHandle } from '../../../../shared/resize-handle/resize-handle';
import { ChangesList } from '../../../changes/components/changes-list/changes-list';
import { ProjectChanges } from '../../../changes/logic/project-changes';
import { EditorQuestions } from '../../../editor/components/editor-questions/editor-questions';
import { FileSearch } from '../../../files/components/file-search/file-search';
import { FileTree } from '../../../files/components/file-tree/file-tree';
import { FileMoving } from '../../../files/logic/file-moving';
import { TabClosing } from '../../../editor/logic/tab-closing';
import { AgentSending } from '../../../terminals/logic/agent-sending';
import { SettingsDialog, SettingsSection } from '../../../settings/components/settings-dialog/settings-dialog';
import { ProjectList } from '../../components/project-list/project-list';
import { ZoneGrid } from '../../components/zone-grid/zone-grid';

@Component({
  imports: [AgentUsage, 
    Button,
    ChangesList,
    EditorQuestions,
    FileSearch,
    FileTree,
    Icon,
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
  private readonly store = inject(DataStore);

  protected readonly changes = inject(ProjectChanges);
  protected readonly changeCount = computed(() => formatChangeCount(this.changes.count()));
  protected readonly sending = inject(AgentSending);
  protected readonly sendingNotice = this.sending.notice;
  protected readonly moving = inject(FileMoving);
  protected readonly minWidth = MIN_PANEL_WIDTH;
  protected readonly maxWidth = MAX_PANEL_WIDTH;
  protected readonly widths = linkedSignal(() => this.store.panelWidths());
  protected readonly hidden = computed(() => ({
    projects: this.store.hiddenPanels().includes('projects'),
    files: this.store.hiddenPanels().includes('files'),
  }));
  protected readonly saveFailed = signal(false);
  protected readonly settings = signal<SettingsSection | null>(null);
  protected readonly settingsProject = signal<string | null>(null);
  protected readonly projectRoot = computed(() => this.store.activeProject()?.path ?? null);
  protected readonly showingResults = linkedSignal({ source: this.projectRoot, computation: () => false });
  private readonly search = viewChild.required(FileSearch);
  private readonly injector = inject(Injector);
  private readonly tree = viewChild(FileTree);
  private readonly changesList = viewChild(ChangesList);
  private readonly closing = inject(TabClosing);
  private readonly system = systemFor(navigator.userAgent);
  constructor() {
    const router = inject(Router);
    effect(() => {
      if (this.closing.removedFiles() > 0) {
        untracked(() => void this.tree()?.refresh());
      }
    });
    effect(() => {
      if (this.store.projects().length === 0) {
        void router.navigateByUrl('/');
      }
    });
    const onShortcut = (event: KeyboardEvent) => void this.onChangesShortcut(event);
    window.addEventListener('keydown', onShortcut, { capture: true });
    inject(DestroyRef).onDestroy(() =>
      window.removeEventListener('keydown', onShortcut, { capture: true }),
    );
  }

  protected toggleChanges(): void {
    this.changes.showList(!this.changes.listOpen());
  }

  protected async refreshPanel(): Promise<void> {
    await (this.changes.listOpen() ? this.changes.refresh() : this.tree()?.refresh());
  }

  private async onChangesShortcut(event: KeyboardEvent): Promise<void> {
    if (
      shortcutFor(event, this.system)?.id !== 'show-changes' ||
      belongsToTerminal(event, this.system) ||
      document.querySelector('dialog[open]')
    ) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    this.search().clear();
    this.changes.showList(true);
    if (this.hidden().files) {
      await this.toggle('files');
    }
    afterNextRender(() => this.changesList()?.focus(), { injector: this.injector });
  }

  protected openSettings(section: SettingsSection, project: string | null = null): void {
    this.settingsProject.set(project);
    this.settings.set(section);
  }

  protected async onKeydown(event: KeyboardEvent): Promise<void> {
    if (
      event.defaultPrevented ||
      shortcutFor(event, this.system)?.id !== 'filter-files' ||
      document.querySelector('dialog[open]')
    ) {
      return;
    }
    event.preventDefault();
    if (this.hidden().files) {
      await this.toggle('files');
    }
    afterNextRender(() => this.search().focus(), { injector: this.injector });
  }

  protected async undoMove(): Promise<void> {
    (this.changes.listOpen() ? this.changesList() : this.tree())?.focus();
    await this.moving.undo();
  }

  protected async toggle(side: PanelSide): Promise<void> {
    this.saveFailed.set(!(await this.store.togglePanel(side)));
  }

  protected onWidth(side: PanelSide, width: number): void {
    this.widths.update((widths) => ({ ...widths, [side]: width }));
  }

  protected async save(side: PanelSide, width: number): Promise<void> {
    const saved = await this.store.setPanelWidth(side, width);
    this.saveFailed.set(!saved);
    if (!saved) {
      this.widths.set(this.store.panelWidths());
    }
  }
}
