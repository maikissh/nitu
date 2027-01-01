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

import { formatLoadProblem } from './app-load-problem';
import { DataStore } from './data/data-store';
import { DraftsStore } from './data/store/drafts-store';
import { ProjectsStore } from './data/store/projects-store';
import { SettingsStore } from './data/store/settings-store';
import { applyAppMenu, onMenuAbout, onMenuSettings } from './data/settings/appearance/window/app-menu';
import { applyTrayIcon, applyTrayMenu, onTrayUpdateCheck } from './data/settings/appearance/window/system-tray';
import { usesOwnTitleBar } from './data/settings/appearance/window/title-bar';
import { applyWindowFrame, isWindowDecorated } from './data/settings/appearance/window/window-frame';
import { applyZoom } from './data/settings/appearance/scale/webview-zoom';
import { ZoomChange } from './data/settings/appearance/scale/zoom';
import { LanguageId, ShortcutId } from './data/models';
import { AgentsChoice } from './features/settings/components/agents-choice/agents-choice';
import { LanguagesChoice } from './features/settings/components/languages-choice/languages-choice';
import { SettingsDialog } from './features/settings/components/settings-dialog/settings-dialog';
import { TitleBar } from './features/settings/components/title-bar/title-bar';
import { UpdateNotice } from './features/settings/components/update-notice/update-notice';
import { WelcomeIntro } from './features/settings/components/welcome-intro/welcome-intro';
import { ProjectQuestion } from './features/projects/components/project-question/project-question';
import { LanguageInstalls } from './features/settings/logic/language-installs';
import { UpdateState } from './features/settings/logic/update-state';
import { SearchWindow } from './features/search/components/search-window/search-window';
import { keepsNativeMenu } from './shared/context-menu/native-menu';
import { showFocusOnlyWithKeyboard } from './shared/focus/keyboard-focus';
import { pasteWithMiddleClickOnlyInText } from './shared/mouse/middle-paste';
import { Button } from './shared/button/button';
import { Icon } from './shared/icon/icon';
import { systemFor } from './data/values/system/system';
import { isCommandKeyHeld } from './data/values/shortcuts/command-key';
import { captureKeydown, shortcutFor } from './shared/shortcuts/shortcuts';
import { texts } from './texts/texts';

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
    TitleBar,
    UpdateNotice,
    WelcomeIntro,
  ],
  templateUrl: './app.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'l-app',
    '(document:contextmenu)': 'onContextMenu($event)',
  },
})
export class App {
  private readonly settingsStore = inject(SettingsStore);
  private readonly projectsStore = inject(ProjectsStore);
  private readonly store = inject(DataStore);
  private readonly draftsStore = inject(DraftsStore);
  private readonly updates = inject(UpdateState);
  private readonly system = systemFor(navigator.userAgent);

  protected readonly texts = texts;
  protected readonly languages = inject(LanguageInstalls);
  private badgeTimer: ReturnType<typeof setTimeout> | undefined;
  protected readonly zoomBadge = signal(false);
  protected readonly zoom = this.settingsStore.zoom;
  protected readonly newcomer =
    !this.settingsStore.agentsChosen() &&
    !this.settingsStore.languagesChosen() &&
    this.projectsStore.projects().length === 0 &&
    !this.dataLost();
  protected readonly step = signal<OnboardingStep>('intro');
  protected readonly revisitingIntro = signal(false);
  protected readonly showIntro = computed(
    () => this.revisitingIntro() || (this.newcomer && this.step() === 'intro'),
  );
  protected readonly agentsAsked = signal(false);
  protected readonly settingUpAgents = signal(false);
  protected readonly revisitingAgents = signal(false);
  protected readonly askAgents = computed(
    () =>
      this.settingUpAgents() ||
      (!this.revisitingIntro() &&
        (this.revisitingAgents() ||
          (this.newcomer
            ? this.step() === 'agents'
            : !this.agentsAsked() && !this.settingsStore.agentsChosen() && !this.dataLost()))),
  );
  protected readonly languagesAsked = signal(false);
  protected readonly askLanguages = computed(() =>
    this.newcomer
      ? this.step() === 'languages'
      : !this.languagesAsked() &&
        !this.askAgents() &&
        !this.settingsStore.languagesChosen() &&
        !this.dataLost(),
  );
  protected readonly askProject = computed(
    () => this.newcomer && this.step() === 'project' && this.projectsStore.projects().length === 0,
  );
  protected readonly onboarding = computed(
    () => this.showIntro() || this.askAgents() || this.askLanguages() || this.askProject(),
  );
  private readonly decorated = signal(true);
  protected readonly ownTitleBar = computed(() =>
    usesOwnTitleBar(this.system, this.decorated(), this.onboarding()),
  );
  protected readonly shownSettings = signal<'about' | 'appearance' | null>(null);
  protected readonly pickedLanguages = signal<readonly LanguageId[]>([]);
  protected readonly zoomPercent = computed(() => Math.round(this.zoom() * 100));

  protected readonly noticeMessage = computed(() => {
    const problem = this.store.loadProblem();
    if (this.draftsStore.draftFailed()) {
      return texts().notices.draftFailed;
    }
    return problem ? formatLoadProblem(problem) : null;
  });

  constructor() {
    this.updates.start();
    const trayCheck = onTrayUpdateCheck(() => this.checkFromTray()).catch(() => undefined);
    inject(DestroyRef).onDestroy(() => void trayCheck.then((stop) => stop?.()).catch(() => undefined));
    if (this.system === 'macos') {
      this.followAppMenu();
    }
    effect(() => {
      const picked = this.pickedLanguages();
      const over = this.step() === 'done' || this.projectsStore.projects().length > 0;
      if (this.newcomer && over && picked.length) {
        untracked(() => {
          this.pickedLanguages.set([]);
          void this.languages.installInBackground(picked);
        });
      }
    });
    if (this.system === 'windows') {
      effect(() => void applyWindowFrame(!this.ownTitleBar()).catch(() => undefined));
    } else {
      void isWindowDecorated()
        .then((decorated) => this.decorated.set(decorated))
        .catch(() => undefined);
    }
    effect(() => void applyZoom(this.settingsStore.zoom()).catch(() => undefined));
    effect(() => void applyTrayIcon(this.settingsStore.trayIcon()).catch(() => undefined));
    effect(() => void applyTrayMenu(texts().tray).catch(() => undefined));
    const onWheel = (event: WheelEvent) => {
      if (isCommandKeyHeld(event, this.system) && this.settingsStore.wheelZoom() && event.deltaY !== 0) {
        event.preventDefault();
        event.stopPropagation();
        void this.changeZoom(event.deltaY < 0 ? 'in' : 'out');
      }
    };
    inject(DestroyRef).onDestroy(captureKeydown(window, (event) => this.onKeydown(event)));
    window.addEventListener('wheel', onWheel, { capture: true, passive: false });
    inject(DestroyRef).onDestroy(() => window.removeEventListener('wheel', onWheel, { capture: true }));
    inject(DestroyRef).onDestroy(showFocusOnlyWithKeyboard(document.documentElement));
    inject(DestroyRef).onDestroy(pasteWithMiddleClickOnlyInText(window));
  }

  private checkFromTray(): void {
    if (this.onboarding()) {
      return;
    }
    this.updates.requestCheck();
    if (!this.updates.settingsOpen()) {
      this.shownSettings.set('about');
    }
  }

  private followAppMenu(): void {
    const listeners = [
      onMenuAbout(() => this.openFromMenu('about')),
      onMenuSettings(() => this.openFromMenu('appearance')),
    ].map((listener) => listener.catch(() => undefined));
    inject(DestroyRef).onDestroy(() =>
      listeners.forEach((listener) => void listener.then((stop) => stop?.()).catch(() => undefined)),
    );
    effect(() => void applyAppMenu(texts().appMenu).catch(() => undefined));
  }

  private openFromMenu(section: 'about' | 'appearance'): void {
    if (this.onboarding()) {
      return;
    }
    if (this.updates.settingsOpen()) {
      if (section === 'about') {
        this.updates.requestCheck();
      }
    } else if (!document.querySelector('dialog[open]')) {
      this.shownSettings.set(section);
    }
  }

  private dataLost(): boolean {
    const kind = this.store.loadProblem()?.kind;
    return kind === 'unreadable' || kind === 'damaged';
  }

  protected leaveAgents(): void {
    this.settingUpAgents.set(false);
    if (this.newcomer) {
      this.step.set('languages');
    } else {
      this.revisitingAgents.set(false);
      this.agentsAsked.set(true);
    }
  }

  protected backToIntro(): void {
    if (this.newcomer) {
      this.step.set('intro');
    } else {
      this.revisitingAgents.set(true);
      this.revisitingIntro.set(true);
    }
  }

  protected leaveIntro(): void {
    if (this.newcomer) {
      this.step.set('agents');
    } else {
      this.revisitingIntro.set(false);
    }
  }

  protected backToAgents(): void {
    if (this.newcomer) {
      this.step.set('agents');
    } else {
      this.revisitingAgents.set(true);
    }
  }

  protected onContextMenu(event: Event): void {
    if (!keepsNativeMenu(event.target, window.getSelection()?.toString() ?? '')) {
      event.preventDefault();
    }
  }

  private onKeydown(event: KeyboardEvent): void {
    const press = shortcutFor(event, this.settingsStore.shortcuts(), this.system);
    const change = press && ZOOM_SHORTCUTS[press.id];
    if (change) {
      event.preventDefault();
      event.stopPropagation();
      void this.changeZoom(change);
    }
  }

  private async changeZoom(change: ZoomChange): Promise<void> {
    await this.settingsStore.changeZoom(change);
    this.zoomBadge.set(true);
    clearTimeout(this.badgeTimer);
    this.badgeTimer = setTimeout(() => this.zoomBadge.set(false), ZOOM_BADGE_MS);
  }
}
