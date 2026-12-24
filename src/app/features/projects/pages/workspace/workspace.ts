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
import { CodeEditor } from '../../../editor/components/code-editor/code-editor';
import { EditorQuestions } from '../../../editor/components/editor-questions/editor-questions';
import { EditorTabs } from '../../../editor/components/editor-tabs/editor-tabs';
import { FileTree } from '../../../files/components/file-tree/file-tree';
import { SettingsDialog } from '../../../settings/components/settings-dialog/settings-dialog';
import { OpenFolderButton } from '../../components/open-folder-button/open-folder-button';
import { ProjectList } from '../../components/project-list/project-list';

@Component({
  imports: [
    Button,
    CodeEditor,
    EditorQuestions,
    EditorTabs,
    FileTree,
    Icon,
    OpenFolderButton,
    ProjectList,
    ResizeHandle,
    SettingsDialog,
    ShortcutList,
  ],
  templateUrl: './workspace.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'l-page l-page--column l-page--fill l-page--gap-3' },
})
export class Workspace {
  private readonly store = inject(DataStore);

  protected readonly minWidth = MIN_PANEL_WIDTH;
  protected readonly maxWidth = MAX_PANEL_WIDTH;
  protected readonly widths = linkedSignal(() => this.store.panelWidths());
  protected readonly saveFailed = signal(false);
  protected readonly settingsOpen = signal(false);
  protected readonly hasTabs = computed(() => !!this.store.activeProject()?.activeTab);

  constructor() {
    const router = inject(Router);
    effect(() => {
      if (this.store.projects().length === 0) {
        void router.navigateByUrl('/');
      }
    });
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
