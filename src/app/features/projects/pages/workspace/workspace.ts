import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';

import { DataStore } from '../../../../data/data-store';
import { PanelSide } from '../../../../data/models';
import { MAX_PANEL_WIDTH, MIN_PANEL_WIDTH } from '../../../../data/projects/panel-widths';
import { Button } from '../../../../shared/button/button';
import { Icon } from '../../../../shared/icon/icon';
import { ResizeHandle } from '../../../../shared/resize-handle/resize-handle';
import { ShortcutList } from '../../../../shared/shortcut-list/shortcut-list';
import { EditorView } from '../../../editor/components/editor-view/editor-view';
import { EditorQuestions } from '../../../editor/components/editor-questions/editor-questions';
import { EditorTabs } from '../../../editor/components/editor-tabs/editor-tabs';
import { FileSearch } from '../../../files/components/file-search/file-search';
import { FileTree } from '../../../files/components/file-tree/file-tree';
import { SettingsDialog } from '../../../settings/components/settings-dialog/settings-dialog';
import { ProjectList } from '../../components/project-list/project-list';

@Component({
  imports: [
    Button,
    EditorView,
    EditorQuestions,
    EditorTabs,
    FileSearch,
    FileTree,
    Icon,
    ProjectList,
    ResizeHandle,
    SettingsDialog,
    ShortcutList,
  ],
  templateUrl: './workspace.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'l-page l-page--column l-page--fill l-page--padding-2' },
})
export class Workspace {
  private readonly store = inject(DataStore);

  protected readonly minWidth = MIN_PANEL_WIDTH;
  protected readonly maxWidth = MAX_PANEL_WIDTH;
  protected readonly widths = linkedSignal(() => this.store.panelWidths());
  protected readonly hidden = computed(() => ({
    projects: this.store.hiddenPanels().includes('projects'),
    files: this.store.hiddenPanels().includes('files'),
  }));
  protected readonly saveFailed = signal(false);
  protected readonly settingsOpen = signal(false);
  protected readonly projectRoot = computed(() => this.store.activeProject()?.path ?? null);
  protected readonly finding = linkedSignal({ source: this.projectRoot, computation: () => false });
  protected readonly showingResults = linkedSignal({ source: this.finding, computation: () => false });
  protected readonly hasTabs = computed(() => !!this.store.activeProject()?.activeTab);

  constructor() {
    const router = inject(Router);
    effect(() => {
      if (this.store.projects().length === 0) {
        void router.navigateByUrl('/');
      }
    });
  }

  protected toggleFinding(): void {
    this.finding.update((finding) => !finding);
  }

  protected closeFinding(): void {
    this.finding.set(false);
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
