import { DestroyRef, Injectable, computed, effect, inject, untracked } from '@angular/core';

import { SettingsStore } from '../../../../data/store/settings-store';
import { OpenTerminals } from './open-terminals';

@Injectable({ providedIn: 'root' })
export class TerminalAppearance {
  private readonly settingsStore = inject(SettingsStore);
  private readonly terminals = inject(OpenTerminals);

  readonly font = computed(() => ({
    font: this.settingsStore.terminalFont(),
    fontSize: this.settingsStore.terminalFontSize(),
  }));

  constructor() {
    effect(() => {
      const blink = !this.settingsStore.reduceMotion();
      this.terminals.all().forEach((session) => session.setCursorBlink(blink));
    });
    effect(() => {
      const font = this.font();
      untracked(() => this.terminals.all().forEach((session) => void session.setFont(font)));
    });
    this.followTheme();
  }

  private followTheme(): void {
    const apply = () => this.terminals.all().forEach((session) => session.applyTheme());
    const observer = new MutationObserver(apply);
    observer.observe(document.documentElement, { attributeFilter: ['data-theme'] });
    const light = window.matchMedia?.('(prefers-color-scheme: light)');
    light?.addEventListener('change', apply);
    inject(DestroyRef).onDestroy(() => {
      observer.disconnect();
      light?.removeEventListener('change', apply);
    });
  }
}
