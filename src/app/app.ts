import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { DRAFT_FAILURE, formatLoadProblem } from './app-load-problem';
import { DataStore } from './data/data-store';
import { applyTrayIcon } from './data/settings/appearance/system-tray';
import { applyZoom } from './data/settings/appearance/webview-zoom';
import { ZoomChange } from './data/settings/appearance/zoom';
import { LanguageId } from './data/models';
import { AgentsChoice } from './features/settings/components/agents-choice/agents-choice';
import { LanguagesChoice } from './features/settings/components/languages-choice/languages-choice';
import { SettingsDialog } from './features/settings/components/settings-dialog/settings-dialog';
import { WelcomeIntro } from './features/settings/components/welcome-intro/welcome-intro';
import { ProjectQuestion } from './features/projects/components/project-question/project-question';
import { LanguageInstalls } from './features/settings/logic/language-installs';
import { SearchWindow } from './features/search/components/search-window/search-window';
import { keepsNativeMenu } from './shared/context-menu/native-menu';
import { Button } from './shared/button/button';
import { Icon } from './shared/icon/icon';
import { ShortcutId, shortcutFor, systemFor } from './shared/shortcuts/shortcuts';

type OnboardingStep = 'intro' | 'agents' | 'languages' | 'project' | 'done';

const ZOOM_BADGE_MS = 1200;

const ZOOM_SHORTCUTS: Partial<Record<ShortcutId, ZoomChange>> = {
  'zoom-in': 'in',
  'zoom-out': 'out',
  'zoom-reset': 'reset',
};

@Component({
  selector: 'nt-root',
  imports: [
    AgentsChoice,
    Button,
    Icon,
    LanguagesChoice,
    ProjectQuestion,
    RouterOutlet,
    SearchWindow,
    SettingsDialog,
    WelcomeIntro,
  ],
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
  protected readonly newcomer =
    !this.store.agentsChosen() &&
    !this.store.languagesChosen() &&
    this.store.projects().length === 0 &&
    this.store.loadProblem()?.kind !== 'unreadable';
  protected readonly step = signal<OnboardingStep>('intro');
  protected readonly showIntro = computed(() => this.newcomer && this.step() === 'intro');
  protected readonly agentsAsked = signal(false);
  protected readonly settingUpAgents = signal(false);
  protected readonly askAgents = computed(
    () =>
      this.settingUpAgents() ||
      (this.newcomer
        ? this.step() === 'agents'
        : !this.agentsAsked() &&
          !this.store.agentsChosen() &&
          this.store.loadProblem()?.kind !== 'unreadable'),
  );
  protected readonly languagesAsked = signal(false);
  protected readonly askLanguages = computed(() =>
    this.newcomer
      ? this.step() === 'languages'
      : !this.languagesAsked() &&
        !this.askAgents() &&
        !this.store.languagesChosen() &&
        this.store.loadProblem()?.kind !== 'unreadable',
  );
  protected readonly askProject = computed(
    () => this.newcomer && this.step() === 'project' && this.store.projects().length === 0,
  );
  protected readonly pickedLanguages = signal<readonly LanguageId[]>([]);
  protected readonly zoomPercent = computed(() => Math.round(this.zoom() * 100));

  protected readonly noticeMessage = computed(() => {
    const problem = this.store.loadProblem();
    if (this.store.draftFailed()) {
      return DRAFT_FAILURE;
    }
    return problem ? formatLoadProblem(problem) : null;
  });

  constructor() {
    effect(() => {
      const picked = this.pickedLanguages();
      const over = this.step() === 'done' || this.store.projects().length > 0;
      if (this.newcomer && over && picked.length) {
        untracked(() => {
          this.pickedLanguages.set([]);
          void this.languages.installInBackground(picked);
        });
      }
    });
    effect(() => void applyZoom(this.store.zoom()).catch(() => undefined));
    effect(() => void applyTrayIcon(this.store.trayIcon()).catch(() => undefined));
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

  protected leaveAgents(): void {
    this.settingUpAgents.set(false);
    if (this.newcomer) {
      this.step.set('languages');
    } else {
      this.agentsAsked.set(true);
    }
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
