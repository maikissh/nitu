import { DOCUMENT, Injectable, effect, inject } from '@angular/core';

import { DataStore } from '../../data/data-store';

@Injectable({ providedIn: 'root' })
export class ReduceMotionApplier {
  private readonly store = inject(DataStore);
  private readonly root = inject(DOCUMENT).documentElement;

  constructor() {
    effect(() => this.apply());
  }

  apply(): void {
    this.root.classList.toggle('reduce-motion', this.store.reduceMotion());
  }
}
