import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';

import { ProjectsStore } from '../../../../data/store/projects-store';
import { SettingsStore } from '../../../../data/store/settings-store';
import { TabsStore } from '../../../../data/store/tabs-store';
import { TextMatch } from '../../../../data/models';
import { joinPath } from '../../../../data/values/paths/file-paths';
import { Dialog } from '../../../../shared/dialog/dialog';
import { Icon } from '../../../../shared/icon/icon';
import { systemFor } from '../../../../data/values/system/system';
import { belongsToTerminal, shortcutFor } from '../../../../shared/shortcuts/shortcuts';
import { texts } from '../../../../texts/texts';
import { EditorReveal, FilePosition } from '../../../editor/logic/view/panels/editor-reveal';
import { SearchRequests } from '../../logic/search-requests';
import { SearchPanel } from '../search-panel/search-panel';

@Component({
  selector: 'nt-search-window',
  imports: [Dialog, Icon, SearchPanel],
  templateUrl: './search-window.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SearchWindow {
  private readonly projectsStore = inject(ProjectsStore);
  private readonly tabsStore = inject(TabsStore);
  private readonly settingsStore = inject(SettingsStore);
  private readonly reveal = inject(EditorReveal);
  private readonly system = systemFor(navigator.userAgent);
  private opening = false;

  protected readonly texts = texts;
  protected readonly mode = inject(SearchRequests).mode;
  protected readonly root = computed(() => this.projectsStore.activeProject()?.path ?? null);
  protected readonly openFailed = signal(false);
  protected readonly heading = computed(() => {
    const id = this.mode() === 'text' ? 'find-text' : 'find-file';
    return texts().shortcuts.labels[id];
  });

  constructor() {
    const onShortcut = (event: KeyboardEvent) => this.onShortcut(event);
    window.addEventListener('keydown', onShortcut, { capture: true });
    inject(DestroyRef).onDestroy(() =>
      window.removeEventListener('keydown', onShortcut, { capture: true }),
    );
  }

  protected close(): void {
    this.mode.set(null);
    this.openFailed.set(false);
  }

  protected openFile(path: string): Promise<void> {
    return this.open(path, null);
  }

  protected openMatch({ path, line, column }: TextMatch): Promise<void> {
    return this.open(path, { line, column });
  }

  private async open(relative: string, position: FilePosition | null): Promise<void> {
    const project = this.root();
    if (project === null || this.opening) {
      return;
    }
    this.opening = true;
    const path = joinPath(project, relative);
    const opened = await this.tabsStore.openTab(project, path);
    this.opening = false;
    if (this.mode() === null) {
      return;
    }
    if (!opened) {
      this.openFailed.set(true);
      return;
    }
    this.close();
    this.reveal.request({ project, path, position });
  }

  private onShortcut(event: KeyboardEvent): void {
    const press = shortcutFor(event, this.settingsStore.shortcuts(), this.system);
    if (
      (press?.id !== 'find-file' && press?.id !== 'find-text') ||
      belongsToTerminal(event, this.settingsStore.shortcuts(), this.system)
    ) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    const otherDialog = this.mode() === null && document.querySelector('dialog[open]');
    if (this.root() !== null && !otherDialog) {
      this.mode.set(press.id === 'find-file' ? 'name' : 'text');
    }
  }
}
