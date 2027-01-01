import { TestBed } from '@angular/core/testing';
import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';

import { DataStore } from '../../data/data-store';
import { SettingsStore } from '../../data/store/settings-store';
import { locale, useLocale } from '../../texts/texts';
import { LocaleApplier } from './locale-applier';

describe('LocaleApplier', () => {
  beforeEach(() => {
    mockIPC((command) =>
      command === 'read_data_file' ? { kind: 'found', data: { version: 1, locale: 'en' } } : null,
    );
  });

  afterEach(() => {
    clearMocks();
    document.documentElement.removeAttribute('lang');
    useLocale('es');
  });

  it('applies the saved language right away', async () => {
    await TestBed.inject(DataStore).load();

    TestBed.inject(LocaleApplier).apply();

    expect(locale()).toBe('en');
    expect(document.documentElement.lang).toBe('en');
  });

  it('follows later language changes', async () => {
    const store = TestBed.inject(DataStore);
    const settingsStore = TestBed.inject(SettingsStore);
    await store.load();
    TestBed.inject(LocaleApplier);

    await settingsStore.setLocale('es');
    TestBed.tick();

    expect(locale()).toBe('es');
    expect(document.documentElement.lang).toBe('es');
  });
});
