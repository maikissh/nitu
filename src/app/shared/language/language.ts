import { DOCUMENT, Injectable, Signal, computed, effect, inject, signal } from '@angular/core';

export type LanguageId = 'en' | 'es';

const STORAGE_KEY = 'nitu-web-language';

@Injectable({ providedIn: 'root' })
export class Language {
  readonly current = signal<LanguageId>(readStored());

  constructor() {
    const page = inject(DOCUMENT).documentElement;
    effect(() => (page.lang = this.current()));
  }

  texts<T>(texts: Record<LanguageId, T>): Signal<T> {
    return computed(() => texts[this.current()]);
  }

  toggle(): void {
    this.current.update((language) => (language === 'en' ? 'es' : 'en'));
    try {
      localStorage.setItem(STORAGE_KEY, this.current());
    } catch {
      return;
    }
  }
}

function readStored(): LanguageId {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'es' ? 'es' : 'en';
  } catch {
    return 'en';
  }
}
