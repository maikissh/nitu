import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  afterRenderEffect,
  computed,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';

import { DataStore } from '../../../../data/data-store';
import { Icon } from '../../../../shared/icon/icon';
import { shortcutFor, systemFor } from '../../../../shared/shortcuts/shortcuts';
import { DocumentSaving } from '../../logic/document-saving';
import { EDITOR_PANEL_ID, editorTabId } from '../../logic/editor-panel-ids';
import { TabClosing } from '../../logic/tab-closing';
import { tabKeyTarget } from './editor-tabs-keys';
import { tabLabels } from './editor-tabs-labels';

@Component({
  selector: 'nt-editor-tabs',
  imports: [Icon],
  templateUrl: './editor-tabs.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'editor-tabs' },
})
export class EditorTabs {
  private readonly store = inject(DataStore);
  private readonly closing = inject(TabClosing);
  private readonly saving = inject(DocumentSaving);
  private readonly injector = inject(Injector);
  private readonly list = viewChild.required<ElementRef<HTMLElement>>('list');
  private readonly system = systemFor(navigator.userAgent);

  protected readonly panelId = EDITOR_PANEL_ID;
  protected readonly saveFailed = signal(false);
  protected readonly fileFailure = this.saving.failure;
  protected readonly tabs = computed(() => {
    const project = this.store.activeProject();
    return tabLabels(project?.tabs ?? []).map((label, index) => ({
      ...label,
      id: editorTabId(index),
      active: label.path === project!.activeTab,
      unsaved: this.store.hasDraft(project!.path, label.path),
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
    if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) {
      return;
    }
    const tabs = this.tabs();
    if (event.key === 'Delete') {
      event.preventDefault();
      void this.closeAndKeepFocus(tabs[index].path);
      return;
    }
    const target = tabKeyTarget(tabs.length, index, event.key);
    if (target === null) {
      return;
    }
    event.preventDefault();
    this.tabButtons()[target].focus();
    void this.activate(tabs[target].path);
  }

  protected onWheel(event: WheelEvent): void {
    const list = this.list().nativeElement;
    if (event.deltaY && !event.shiftKey && list.scrollWidth > list.clientWidth) {
      event.preventDefault();
      list.scrollLeft += event.deltaY;
    }
  }

  private onShortcut(event: KeyboardEvent): void {
    const press = shortcutFor(event, this.system);
    if (press?.id !== 'save' && press?.id !== 'close-tab' && press?.id !== 'go-to-tab') {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    const project = this.store.activeProject();
    if (!project?.activeTab || document.querySelector('dialog[open]')) {
      return;
    }
    if (press.id === 'save') {
      if (!event.repeat) {
        void this.saving.save(project.path, project.activeTab);
      }
    } else if (press.number !== null) {
      const path = project.tabs[press.number - 1];
      if (path !== undefined) {
        const focused = this.hasFocus();
        void this.activate(path);
        if (focused) {
          this.tabButtons()[press.number - 1].focus();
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
    if (this.tabs().length > 0) {
      afterNextRender(
        () => this.list().nativeElement.querySelector<HTMLElement>('[tabindex="0"]')?.focus(),
        { injector: this.injector },
      );
    }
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
