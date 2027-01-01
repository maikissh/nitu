import { TestBed } from '@angular/core/testing';
import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';

import { DataStore } from '../../data/data-store';
import { SettingsStore } from '../../data/store/settings-store';
import { ReduceMotionApplier } from './reduce-motion-applier';

describe('ReduceMotionApplier', () => {
  beforeEach(() => {
    mockIPC((command) =>
      command === 'read_data_file' ? { kind: 'found', data: { version: 1, reduceMotion: true } } : null,
    );
  });

  afterEach(() => {
    clearMocks();
    document.documentElement.classList.remove('reduce-motion');
  });

  it('marks the root element and follows later changes', async () => {
    const store = TestBed.inject(DataStore);
    const settingsStore = TestBed.inject(SettingsStore);
    await store.load();

    TestBed.inject(ReduceMotionApplier).apply();

    expect(document.documentElement.classList.contains('reduce-motion')).toBe(true);

    await settingsStore.setReduceMotion(false);
    TestBed.tick();

    expect(document.documentElement.classList.contains('reduce-motion')).toBe(false);
  });
});
