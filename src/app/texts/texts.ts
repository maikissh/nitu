import { computed, signal } from '@angular/core';

import { Locale } from '../data/models';
import { en } from './en';
import { Texts, es } from './es';

const TEXTS: Record<Locale, Texts> = { en, es };

export const LOCALE_OPTIONS: readonly { id: Locale; name: string }[] = [
  { id: 'en', name: 'English' },
  { id: 'es', name: 'Español' },
];

const activeLocale = signal<Locale>('es');

export const locale = activeLocale.asReadonly();

export const texts = computed(() => TEXTS[activeLocale()]);

export function useLocale(next: Locale): void {
  activeLocale.set(next);
}
