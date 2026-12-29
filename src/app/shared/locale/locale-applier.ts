import { DOCUMENT, Injectable, effect, inject } from '@angular/core';

import { DataStore } from '../../data/data-store';
import { useLocale } from '../../texts/texts';

@Injectable({ providedIn: 'root' })
export class LocaleApplier {
  private readonly store = inject(DataStore);
  private readonly root = inject(DOCUMENT).documentElement;

  constructor() {
    effect(() => this.apply());
  }

  apply(): void {
    const locale = this.store.locale();
    useLocale(locale);
    this.root.lang = locale;
  }
}
