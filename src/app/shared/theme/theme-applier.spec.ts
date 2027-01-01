import { TestBed } from '@angular/core/testing';
import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';

import { DataStore } from '../../data/data-store';
import { SettingsStore } from '../../data/store/settings-store';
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
    document.documentElement.removeAttribute('style');
    Reflect.deleteProperty(document, 'startViewTransition');
    vi.unstubAllGlobals();
  });

  function withTransitions() {
    const start = vi.fn((change: () => void) => {
      change();
      return { ready: Promise.resolve(), updateCallbackDone: Promise.resolve() };
    });
    Object.assign(document, { startViewTransition: start });
    return start;
  }

  function systemPrefers(...queries: string[]): void {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: queries.includes(query) }));
  }

  async function render() {
    const store = TestBed.inject(DataStore);
    const settingsStore = TestBed.inject(SettingsStore);
    await store.load();
    const applier = TestBed.inject(ThemeApplier);
    applier.apply();
    const choose = async (theme: 'dark' | 'light' | 'system') => {
      applier.revealFrom(document.body);
      await settingsStore.setTheme(theme);
      TestBed.tick();
    };

    return { store, choose };
  }

  const shown = () => document.documentElement.getAttribute('data-theme');

  it('puts the saved theme on the root element right away', async () => {
    await TestBed.inject(DataStore).load();

    TestBed.inject(ThemeApplier).apply();

    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
  });

  it('follows later theme changes', async () => {
    const store = TestBed.inject(DataStore);
    const settingsStore = TestBed.inject(SettingsStore);
    await store.load();
    TestBed.inject(ThemeApplier);

    await settingsStore.setTheme('system');
    TestBed.tick();

    expect(document.documentElement.getAttribute('data-theme')).toBe('system');
  });

  it('opens the chosen theme from where it was pressed', async () => {
    systemPrefers();
    const start = withTransitions();
    const { choose } = await render();
    expect(start).not.toHaveBeenCalled();

    await choose('dark');

    expect(start).toHaveBeenCalledTimes(1);
    expect(shown()).toBe('dark');
    expect(document.documentElement.style.getPropertyValue('--theme-reveal-radius')).toMatch(/px$/);
  });

  it('changes at once when the web view has no transitions', async () => {
    systemPrefers();
    const { choose } = await render();

    await choose('dark');

    expect(shown()).toBe('dark');
  });

  it('changes at once when the transition fails', async () => {
    systemPrefers();
    Object.assign(document, {
      startViewTransition: () => {
        throw new Error('no');
      },
    });
    const { choose } = await render();

    await choose('dark');

    expect(shown()).toBe('dark');
  });

  it('does not animate with the animations reduced by the option', async () => {
    systemPrefers();
    const start = withTransitions();
    const { choose } = await render();
    await TestBed.inject(SettingsStore).setReduceMotion(true);

    await choose('dark');

    expect(start).not.toHaveBeenCalled();
    expect(shown()).toBe('dark');
  });

  it('does not animate with the animations reduced by the system', async () => {
    systemPrefers('(prefers-reduced-motion: reduce)');
    const start = withTransitions();
    const { choose } = await render();

    await choose('dark');

    expect(start).not.toHaveBeenCalled();
    expect(shown()).toBe('dark');
  });

  it('does not animate when the colors stay the same', async () => {
    systemPrefers('(prefers-color-scheme: light)');
    const start = withTransitions();
    const { choose } = await render();

    await choose('system');

    expect(start).not.toHaveBeenCalled();
    expect(shown()).toBe('system');
  });

  it('does not animate a change that was not chosen in the app window', async () => {
    systemPrefers();
    const start = withTransitions();
    await render();

    await TestBed.inject(SettingsStore).setTheme('dark');
    TestBed.tick();

    expect(start).not.toHaveBeenCalled();
    expect(shown()).toBe('dark');
  });
});
