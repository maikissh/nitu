import { en } from './en/en_index';
import { es } from './es/es_index';
import { locale, texts, useLocale } from './texts';

describe('texts', () => {
  afterEach(() => useLocale('es'));

  it('gives the texts of the active locale and changes with it', () => {
    useLocale('en');
    expect(locale()).toBe('en');
    expect(texts()).toBe(en);

    useLocale('es');
    expect(locale()).toBe('es');
    expect(texts()).toBe(es);
  });
});
