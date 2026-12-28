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
} from '@angular/core';

import { DataStore } from '../../../../data/data-store';
import { Button } from '../../../../shared/button/button';

const FONTS = ['display', 'fira', 'vt', 'cascadia', 'victor', 'plex', 'space', 'hack', 'source', 'ubuntu', 'inconsolata', 'numeric'] as const;
const FONT_FAMILIES = ['Liberation Mono', 'Fira Code', 'VT323', 'Cascadia Code', 'Victor Mono', 'IBM Plex Mono', 'Space Mono', 'Hack', 'Source Code Pro', 'Ubuntu Mono', 'Inconsolata', 'JetBrains Mono'];
export const FONT_CHANGE_MS = 260;

@Component({
  selector: 'nt-welcome-intro',
  imports: [Button],
  templateUrl: './welcome-intro.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WelcomeIntro {
  private readonly store = inject(DataStore);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly step = signal(0);

  readonly finished = output<void>();
  protected readonly leaving = signal(false);

  protected readonly font = computed(() => FONTS[this.step() % FONTS.length]);

  constructor() {
    for (const family of FONT_FAMILIES) {
      void document.fonts?.load(`600 1em "${family}"`);
    }
    const timer = setInterval(() => {
      if (!this.store.reduceMotion() && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        this.step.update((step) => step + 1);
      }
    }, FONT_CHANGE_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
    afterNextRender(() => this.dialog().nativeElement.showModal?.());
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
