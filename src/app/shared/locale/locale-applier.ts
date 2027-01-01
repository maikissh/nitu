import { DOCUMENT, Injectable, effect, inject } from '@angular/core';

import { SettingsStore } from '../../data/store/settings-store';
import { useLocale } from '../../texts/texts';

@Injectable({ providedIn: 'root' })
export class LocaleApplier {
  private readonly settingsStore = inject(SettingsStore);
  private readonly root = inject(DOCUMENT).documentElement;

  constructor() {
    effect(() => this.apply());
  }

  apply(): void {
    const locale = this.settingsStore.locale();
    useLocale(locale);
    this.root.lang = locale;
  }
}
