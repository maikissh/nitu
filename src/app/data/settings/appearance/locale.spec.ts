import { Locale } from '../../models';
import { createInitialData } from '../../storage/initial-data';
import { parseLocale, setLocale } from './locale';

describe('parseLocale', () => {
  it.each<[unknown, Locale]>([
    ['en', 'en'],
    ['es', 'es'],
    ['fr', 'es'],
    ['', 'es'],
    [undefined, 'es'],
    [1, 'es'],
  ])('reads %s as %s', (stored, locale) => {
    expect(parseLocale(stored)).toBe(locale);
  });
});

describe('setLocale', () => {
  const data = Object.freeze(createInitialData());

  it('always writes English without changing the input', () => {
    expect(setLocale(data, 'en')).toEqual({ ...createInitialData(), locale: 'en' });
    expect(data).toEqual(createInitialData());
  });

  it('removes the field when choosing Spanish', () => {
    const changed = Object.freeze({ ...createInitialData(), locale: 'en' as const });

    expect(setLocale(changed, 'es')).not.toHaveProperty('locale');
    expect(changed.locale).toBe('en');
  });

  it('rejects an unknown language', () => {
    expect(setLocale(data, 'fr' as Locale)).toBeNull();
  });
});
