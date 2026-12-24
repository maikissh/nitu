import { TestBed } from '@angular/core/testing';
import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';

import { DataStore } from '../../data/data-store';
import { ThemeApplier } from './theme-applier';

describe('ThemeApplier', () => {
  beforeEach(() => {
    mockIPC((command) =>
      command === 'read_data_file' ? { kind: 'found', data: { version: 1, theme: 'light' } } : null,
    );
  });

  afterEach(() => {
    clearMocks();
    document.documentElement.removeAttribute('data-theme');
  });

  it('puts the saved theme on the root element right away', async () => {
    await TestBed.inject(DataStore).load();

    TestBed.inject(ThemeApplier).apply();

    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
  });

  it('follows later theme changes', async () => {
    const store = TestBed.inject(DataStore);
    await store.load();
    TestBed.inject(ThemeApplier);

    await store.setTheme('system');
    TestBed.tick();

    expect(document.documentElement.getAttribute('data-theme')).toBe('system');
  });
});
