import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { DRAFT_FAILURE, formatLoadProblem } from './app-load-problem';
import { DataStore } from './data/data-store';
import { applyZoom } from './data/settings/webview-zoom';
import { ZoomChange } from './data/settings/zoom';
import { AgentsChoice } from './features/settings/components/agents-choice/agents-choice';
import { LanguagesChoice } from './features/settings/components/languages-choice/languages-choice';
import { LanguageInstalls } from './features/settings/logic/language-installs';
import { SearchWindow } from './features/search/components/search-window/search-window';
import { keepsNativeMenu } from './shared/context-menu/native-menu';
import { Button } from './shared/button/button';
import { Icon } from './shared/icon/icon';
import { ShortcutId, shortcutFor, systemFor } from './shared/shortcuts/shortcuts';

const ZOOM_BADGE_MS = 1200;

const ZOOM_SHORTCUTS: Partial<Record<ShortcutId, ZoomChange>> = {
  'zoom-in': 'in',
  'zoom-out': 'out',
  'zoom-reset': 'reset',
};

@Component({
  selector: 'nt-root',
  imports: [AgentsChoice, Button, Icon, LanguagesChoice, RouterOutlet, SearchWindow],
  templateUrl: './app.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'l-app',
    '(window:keydown)': 'onKeydown($event)',
    '(document:contextmenu)': 'onContextMenu($event)',
  },
})
export class App {
  private readonly store = inject(DataStore);
  private readonly system = systemFor(navigator.userAgent);

  protected readonly languages = inject(LanguageInstalls);
  private badgeTimer: ReturnType<typeof setTimeout> | undefined;
  protected readonly zoomBadge = signal(false);
  protected readonly zoom = this.store.zoom;
  protected readonly agentsAsked = signal(false);
  protected readonly askAgents = computed(
    () =>
      !this.agentsAsked() &&
      !this.store.agentsChosen() &&
      this.store.loadProblem()?.kind !== 'unreadable',
  );
  protected readonly languagesAsked = signal(false);
  protected readonly askLanguages = computed(
    () =>
      !this.languagesAsked() &&
      !this.askAgents() &&
      !this.store.languagesChosen() &&
      this.store.loadProblem()?.kind !== 'unreadable',
  );
  protected readonly zoomPercent = computed(() => Math.round(this.zoom() * 100));

  protected readonly noticeMessage = computed(() => {
    const problem = this.store.loadProblem();
    if (this.store.draftFailed()) {
      return DRAFT_FAILURE;
    }
    return problem ? formatLoadProblem(problem) : null;
  });

  constructor() {
    effect(() => void applyZoom(this.store.zoom()).catch(() => undefined));
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey && this.store.wheelZoom() && event.deltaY !== 0) {
        event.preventDefault();
        event.stopPropagation();
        void this.changeZoom(event.deltaY < 0 ? 'in' : 'out');
      }
    };
    window.addEventListener('wheel', onWheel, { capture: true, passive: false });
    inject(DestroyRef).onDestroy(() => window.removeEventListener('wheel', onWheel, { capture: true }));
  }

  protected onContextMenu(event: Event): void {
    if (!keepsNativeMenu(event.target, window.getSelection()?.toString() ?? '')) {
      event.preventDefault();
    }
  }

  protected onKeydown(event: KeyboardEvent): void {
    const press = shortcutFor(event, this.system);
    const change = press && ZOOM_SHORTCUTS[press.id];
    if (change) {
      event.preventDefault();
      void this.changeZoom(change);
    }
  }

  private async changeZoom(change: ZoomChange): Promise<void> {
    await this.store.changeZoom(change);
    this.zoomBadge.set(true);
    clearTimeout(this.badgeTimer);
    this.badgeTimer = setTimeout(() => this.zoomBadge.set(false), ZOOM_BADGE_MS);
  }
}
