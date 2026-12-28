import { TestBed } from '@angular/core/testing';
import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';

import { App } from './app';
import { DataStore } from './data/data-store';

describe('App', () => {
  afterEach(() => clearMocks());

  it('renders the router outlet', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();

    expect((fixture.nativeElement as HTMLElement).querySelector('router-outlet')).not.toBeNull();
  });

  async function trayIcons(stored: object) {
    const icons: unknown[] = [];
    mockIPC((command, args) => {
      if (command === 'read_data_file') {
        return { kind: 'found', data: { version: 1, ...stored } };
      }
      if (command === 'read_drafts') {
        return { drafts: [], damaged: [] };
      }
      if (command === 'set_tray_icon') {
        icons.push((args as { icon: unknown }).icon);
      }
      return null;
    });
    const store = TestBed.inject(DataStore);
    await store.load();
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    return { fixture, icons, store };
  }

  it('starts with the white logo in the tray', async () => {
    const { icons } = await trayIcons({});

    expect(icons).toEqual(['logo-white']);
  });

  it('applies the saved tray icon on start and each change at once', async () => {
    const { fixture, icons, store } = await trayIcons({ trayIcon: 'logo-black' });
    expect(icons).toEqual(['logo-black']);

    expect(await store.setTrayIcon('normal')).toBe(true);
    await fixture.whenStable();

    expect(icons).toEqual(['logo-black', 'normal']);
  });

  it('opens Settings on Agents when none is installed, and moves on after closing them', async () => {
    HTMLDialogElement.prototype.showModal = () => undefined;
    mockIPC((command) => {
      if (command === 'read_data_file') {
        return { kind: 'found', data: { version: 1, languagesChosen: true } };
      }
      if (command === 'read_drafts') {
        return { drafts: [], damaged: [] };
      }
      return command === 'find_programs' ? [] : null;
    });
    const store = TestBed.inject(DataStore);
    await store.load();
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const button = () =>
      [...element.querySelectorAll('button')].find((other) => other.textContent!.includes('Abrir Ajustes'));

    await vi.waitFor(() => expect(button()).toBeDefined());
    button()!.click();
    await vi.waitFor(() => expect(element.querySelector('nt-agent-settings-list')).not.toBeNull());

    element.querySelector('nt-settings-dialog dialog')!.dispatchEvent(new Event('cancel'));
    await vi.waitFor(() => expect(element.querySelector('nt-settings-dialog')).toBeNull());

    expect(element.querySelector('nt-agents-choice')).toBeNull();
    expect(store.agentsChosen()).toBe(false);
  });
});
