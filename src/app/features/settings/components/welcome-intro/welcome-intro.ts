import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  output,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';

import { SettingsStore } from '../../../../data/store/settings-store';
import { Locale } from '../../../../data/models';
import { Button } from '../../../../shared/button/button';
import { Icon } from '../../../../shared/icon/icon';
import { LOCALE_OPTIONS, locale, texts } from '../../../../texts/texts';

const FONTS = ['display', 'fira', 'vt', 'cascadia', 'victor', 'plex', 'space', 'hack', 'source', 'ubuntu', 'inconsolata', 'numeric'] as const;
const FONT_FAMILIES = ['Liberation Mono', 'Fira Code', 'VT323', 'Cascadia Code', 'Victor Mono', 'IBM Plex Mono', 'Space Mono', 'Hack', 'Source Code Pro', 'Ubuntu Mono', 'Inconsolata', 'JetBrains Mono'];
export const FONT_CHANGE_MS = 260;

@Component({
  selector: 'nt-welcome-intro',
  imports: [Button, Icon],
  templateUrl: './welcome-intro.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WelcomeIntro {
  private readonly settingsStore = inject(SettingsStore);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly localeRadios = viewChildren<ElementRef<HTMLInputElement>>('localeRadio');
  private readonly step = signal(0);

  readonly finished = output<void>();
  protected readonly leaving = signal(false);
  protected readonly saveFailed = signal(false);
  protected readonly texts = texts;
  protected readonly locale = locale;
  protected readonly localeOptions = LOCALE_OPTIONS;

  protected readonly font = computed(() => FONTS[this.step() % FONTS.length]);

  constructor() {
    for (const family of FONT_FAMILIES) {
      void document.fonts?.load(`600 1em "${family}"`);
    }
    const timer = setInterval(() => {
      if (!this.settingsStore.reduceMotion() && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        this.step.update((step) => step + 1);
      }
    }, FONT_CHANGE_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
    afterNextRender(() => this.dialog().nativeElement.showModal?.());
  }

  protected async chooseLocale(chosen: Locale): Promise<void> {
    const saved = await this.settingsStore.setLocale(chosen);
    this.saveFailed.set(!saved);
    if (!saved) {
      for (const radio of this.localeRadios()) {
        radio.nativeElement.checked = radio.nativeElement.value === locale();
      }
    }
  }

  protected skip(event: Event): void {
    event.preventDefault();
    this.leaving.set(true);
  }

  protected onAnimationEnd(event: AnimationEvent): void {
    if (this.leaving() && event.target === event.currentTarget) {
      this.finished.emit();
    }
  }
}
