import { EnvironmentInjector, afterNextRender, signal } from '@angular/core';

import { isTerminalTab, tabKey } from '../../../../../data/projects/workspace/tabs';
import { ProjectsStore } from '../../../../../data/store/projects-store';
import { TabsStore } from '../../../../../data/store/tabs-store';

export interface RenameHost {
  list: () => HTMLElement;
  focusTab: (selector: string) => void;
  saved: (saved: boolean) => void;
}

export class EditorTabsRename {
  readonly renaming = signal<string | null>(null);

  constructor(
    private readonly projectsStore: ProjectsStore,
    private readonly tabsStore: TabsStore,
    private readonly injector: EnvironmentInjector,
    private readonly host: RenameHost,
  ) {}

  onRenameKeydown(event: KeyboardEvent, key: string, current: string): void {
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
    this.host.focusTab(`[data-key="${CSS.escape(key)}"] [role="tab"]`);
  }

  async finishRename(key: string, value: string, current: string): Promise<void> {
    const project = this.projectsStore.activeProject();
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
      this.host.saved(await this.tabsStore.renameTab(project.path, key, chosen));
    }
  }

  startRename(key: string): void {
    this.renaming.set(key);
    afterNextRender(
      () => this.host.list().querySelector<HTMLInputElement>('.editor-tabs__name')?.select(),
      { injector: this.injector },
    );
  }
}
