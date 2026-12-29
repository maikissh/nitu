import { AppData, Locale } from '../../models';

export const NEW_USER_LOCALE: Locale = 'en';

export const UNSTORED_LOCALE: Locale = 'es';

const LOCALES: readonly Locale[] = ['en', 'es'];

function isLocale(value: unknown): value is Locale {
  return LOCALES.some((locale) => locale === value);
}

export function parseLocale(value: unknown): Locale {
  return isLocale(value) ? value : UNSTORED_LOCALE;
}

export function setLocale(data: AppData, locale: Locale): AppData | null {
  if (!isLocale(locale)) {
    return null;
  }
  const { locale: _, ...rest } = data;
  return locale === UNSTORED_LOCALE ? rest : { ...rest, locale };
}
