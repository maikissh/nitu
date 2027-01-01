import { DOCUMENT, Injectable, effect, inject } from '@angular/core';

import { SettingsStore } from '../../data/store/settings-store';

@Injectable({ providedIn: 'root' })
export class ReduceMotionApplier {
  private readonly settingsStore = inject(SettingsStore);
  private readonly root = inject(DOCUMENT).documentElement;

  constructor() {
    effect(() => this.apply());
  }

  apply(): void {
    this.root.classList.toggle('reduce-motion', this.settingsStore.reduceMotion());
  }
}
