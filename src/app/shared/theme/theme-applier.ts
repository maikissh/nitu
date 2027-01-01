import { DOCUMENT, Injectable, effect, inject, untracked } from '@angular/core';

import { SettingsStore } from '../../data/store/settings-store';
import { Theme } from '../../data/models';

interface Point {
  x: number;
  y: number;
}

@Injectable({ providedIn: 'root' })
export class ThemeApplier {
  private readonly settingsStore = inject(SettingsStore);
  private readonly document = inject(DOCUMENT);
  private readonly root = this.document.documentElement;
  private origin: Point | null = null;

  constructor() {
    effect(() => this.apply());
  }

  revealFrom(element: Element): void {
    const { left, top, width, height } = element.getBoundingClientRect();
    this.origin = { x: left + width / 2, y: top + height / 2 };
  }

  apply(): void {
    const theme = this.settingsStore.theme();
    const origin = this.origin;
    this.origin = null;
    if (!origin || !untracked(() => this.canReveal(theme))) {
      this.put(theme);
      return;
    }
    this.reveal(origin);
  }

  private put(theme: Theme): void {
    this.root.setAttribute('data-theme', theme);
  }

  private canReveal(theme: Theme): boolean {
    const current = this.root.getAttribute('data-theme') as Theme | null;
    return (
      typeof this.document.startViewTransition === 'function' &&
      !this.settingsStore.reduceMotion() &&
      !matches('(prefers-reduced-motion: reduce)') &&
      current !== null &&
      shownColors(current) !== shownColors(theme)
    );
  }

  private reveal({ x, y }: Point): void {
    const view = this.document.defaultView!;
    const radius = Math.hypot(Math.max(x, view.innerWidth - x), Math.max(y, view.innerHeight - y));
    this.root.style.setProperty('--theme-reveal-x', `${x}px`);
    this.root.style.setProperty('--theme-reveal-y', `${y}px`);
    this.root.style.setProperty('--theme-reveal-radius', `${radius}px`);
    const change = () => this.put(untracked(() => this.settingsStore.theme()));
    try {
      const transition = this.document.startViewTransition(change);
      void transition.ready.catch(() => undefined);
      void transition.updateCallbackDone.catch(change);
    } catch {
      change();
    }
  }
}

function shownColors(theme: Theme): Theme {
  if (theme !== 'system') {
    return theme;
  }
  return matches('(prefers-color-scheme: light)') ? 'light' : 'dark';
}

function matches(query: string): boolean {
  return window.matchMedia?.(query).matches ?? false;
}
