import { TestBed } from '@angular/core/testing';
import { emit } from '@tauri-apps/api/event';
import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';

import { App } from './app';
import { MENU_ABOUT_EVENT, MENU_SETTINGS_EVENT } from './data/settings/appearance/window/app-menu';
import { TRAY_UPDATE_CHECK_EVENT } from './data/settings/appearance/window/system-tray';
import { DataStore } from './data/data-store';
import { SettingsStore } from './data/store/settings-store';
import { SettingsDialog } from './features/settings/components/settings-dialog/settings-dialog';
import { UpdateState } from './features/settings/logic/update-state';
import { useLocale } from './texts/texts';

describe('App', () => {
  afterEach(() => {
    clearMocks();
    useLocale('es');
  });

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

  it('starts with the black logo in the tray', async () => {
    const { icons } = await trayIcons({});

    expect(icons).toEqual(['normal']);
  });

  it('applies the saved tray icon on start and each change at once', async () => {
    const { fixture, icons } = await trayIcons({ trayIcon: 'logo-green' });
    expect(icons).toEqual(['logo-green']);

    expect(await TestBed.inject(SettingsStore).setTrayIcon('normal')).toBe(true);
    await fixture.whenStable();

    expect(icons).toEqual(['logo-green', 'normal']);
  });

  it('sends the tray menu texts on start and on each language change', async () => {
    const menus: unknown[] = [];
    mockIPC((command, args) => {
      if (command === 'plugin:app|name') {
        return 'Nitu';
      }
      if (command === 'set_tray_menu') {
        menus.push(args);
      }
      return null;
    });
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    await vi.waitFor(() => expect(menus).toEqual([{ show: 'Abrir Nitu', check: 'Buscar actualizaciones', quit: 'Cerrar Nitu' }]));

    useLocale('en');
    await fixture.whenStable();

    await vi.waitFor(() => expect(menus[1]).toEqual({ show: 'Open Nitu', check: 'Check for updates', quit: 'Quit Nitu' }));
    expect(menus).toHaveLength(2);
  });

  it.each([
    [MENU_ABOUT_EVENT, 'nt-about-settings'],
    [MENU_SETTINGS_EVENT, 'nt-settings-dialog nt-select'],
  ])('opens the settings when the Mac menu sends %s', async (event, section) => {
    HTMLDialogElement.prototype.showModal = () => undefined;
    vi.stubGlobal('navigator', { userAgent: 'Macintosh' });
    const menus: unknown[] = [];
    mockIPC(
      (command, args) => {
        if (command === 'plugin:app|name') {
          return 'Nitu';
        }
        if (command === 'set_app_menu') {
          menus.push((args as { texts: unknown }).texts);
        }
        if (command === 'read_data_file') {
          return { kind: 'found', data: { version: 1, agentsChosen: true, languagesChosen: true } };
        }
        if (command === 'read_drafts') {
          return { drafts: [], damaged: [] };
        }
        return command === 'find_programs' ? [] : null;
      },
      { shouldMockEvents: true },
    );
    await TestBed.inject(DataStore).load();
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    await vi.waitFor(() => expect(menus[0]).toMatchObject({ quit: 'Salir de Nitu', selectAll: 'Seleccionar todo' }));

    await emit(event);

    await vi.waitFor(() => {
      fixture.detectChanges();
      expect((fixture.nativeElement as HTMLElement).querySelector(section)).not.toBeNull();
    });
    vi.unstubAllGlobals();
  });

  it('opens about and searches for updates when the tray asks', async () => {
    HTMLDialogElement.prototype.showModal = () => undefined;
    let checks = 0;
    mockIPC(
      (command) => {
        if (command === 'check_for_update') {
          checks += 1;
          return { status: 'upToDate' };
        }
        if (command === 'read_data_file') {
          return { kind: 'found', data: { version: 1, agentsChosen: true, languagesChosen: true } };
        }
        if (command === 'read_drafts') {
          return { drafts: [], damaged: [] };
        }
        return command === 'find_programs' ? [] : null;
      },
      { shouldMockEvents: true },
    );
    await TestBed.inject(DataStore).load();
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const before = checks;

    await emit(TRAY_UPDATE_CHECK_EVENT);

    await vi.waitFor(() => {
      fixture.detectChanges();
      expect((fixture.nativeElement as HTMLElement).querySelector('nt-about-settings')).not.toBeNull();
    });
    expect(checks).toBe(before + 1);
  });

  it('shows the damaged data notice instead of the welcome', async () => {
    mockIPC((command) => {
      if (command === 'read_data_file') {
        return { kind: 'damaged' };
      }
      if (command === 'set_aside_data_file') {
        return '/data/copy.json';
      }
      return command === 'read_drafts' ? { drafts: [], damaged: [] } : null;
    });
    await TestBed.inject(DataStore).load();
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('[role="alert"]')!.textContent).toContain('/data/copy.json');
    expect(element.querySelector('.c-stage, nt-welcome-intro, nt-agents-choice')).toBeNull();
  });

  it('goes back to the agents from the languages also without the welcome', async () => {
    HTMLDialogElement.prototype.showModal = () => undefined;
    mockIPC((command) => {
      if (command === 'read_data_file') {
        return { kind: 'found', data: { version: 1, agentsChosen: true } };
      }
      if (command === 'read_drafts') {
        return { drafts: [], damaged: [] };
      }
      return command === 'find_programs' ? [] : null;
    });
    await TestBed.inject(DataStore).load();
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    element.querySelector<HTMLButtonElement>('nt-languages-choice .dialog__back')!.click();
    await fixture.whenStable();

    await vi.waitFor(() => expect(element.querySelector('nt-agents-choice')).not.toBeNull());
    expect(element.querySelector('nt-languages-choice')).toBeNull();

    const back = () => element.querySelector<HTMLButtonElement>('nt-agents-choice .dialog__back');
    await vi.waitFor(() => expect(back()).not.toBeNull());
    back()!.click();
    await fixture.whenStable();

    expect(element.querySelector('nt-welcome-intro')).not.toBeNull();
    expect(element.querySelector('nt-agents-choice')).toBeNull();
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
    const settingsStore = TestBed.inject(SettingsStore);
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
    expect(settingsStore.agentsChosen()).toBe(false);
  });

  async function renderWithUpdate(check: object) {
    HTMLDialogElement.prototype.showModal = () => undefined;
    mockIPC((command) => {
      if (command === 'read_data_file') {
        return { kind: 'found', data: { version: 1, agentsChosen: true, languagesChosen: true } };
      }
      if (command === 'read_drafts') {
        return { drafts: [], damaged: [] };
      }
      if (command === 'check_for_update') {
        return check;
      }
      return command === 'find_programs' ? [] : null;
    });
    await TestBed.inject(DataStore).load();
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    return { fixture, element: fixture.nativeElement as HTMLElement };
  }

  const newer = { status: 'available', version: '1.0.1', selfUpdate: true };
  const notice = (element: HTMLElement) => element.querySelector('nt-update-notice .c-notice');

  it('announces a new version in both languages and can be closed', async () => {
    const { fixture, element } = await renderWithUpdate(newer);
    await vi.waitFor(() => expect(notice(element)).not.toBeNull());
    expect(notice(element)!.textContent).toContain('Hay una versión nueva: 1.0.1');

    useLocale('en');
    await fixture.whenStable();
    expect(notice(element)!.textContent).toContain('There is a new version: 1.0.1');

    element.querySelector<HTMLButtonElement>('[aria-label="Dismiss notice"]')!.click();
    await fixture.whenStable();

    expect(notice(element)).toBeNull();
    expect(element.querySelector('nt-settings-dialog')).toBeNull();
  });

  it('leads from the new version notice to About', async () => {
    const { fixture, element } = await renderWithUpdate(newer);
    await vi.waitFor(() => expect(notice(element)).not.toBeNull());

    notice(element)!.querySelector('button')!.click();
    await fixture.whenStable();

    await vi.waitFor(() => expect(element.querySelector('nt-about-settings')).not.toBeNull());
    expect(notice(element)).toBeNull();

    element.querySelector('nt-settings-dialog dialog')!.dispatchEvent(new Event('cancel'));
    await vi.waitFor(() => expect(element.querySelector('nt-settings-dialog')).toBeNull());
  });

  it('moves the open settings to About when the tray asks, without a second window', async () => {
    const { fixture, element } = await renderWithUpdate({ status: 'upToDate' });
    const settings = TestBed.createComponent(SettingsDialog);
    await settings.whenStable();

    TestBed.inject(UpdateState).requestCheck();
    await settings.whenStable();

    expect((settings.nativeElement as HTMLElement).querySelector('nt-about-settings')).not.toBeNull();
    expect(TestBed.inject(UpdateState).settingsOpen()).toBe(true);
    expect(element.querySelector('nt-settings-dialog')).toBeNull();
    settings.destroy();
    fixture.destroy();
    expect(TestBed.inject(UpdateState).settingsOpen()).toBe(false);
  });

  it('shows no notice without a new version', async () => {
    const { element } = await renderWithUpdate({ status: 'upToDate' });
    await new Promise((resolve) => setTimeout(resolve));

    expect(element.querySelector('nt-update-notice')).not.toBeNull();
    expect(notice(element)).toBeNull();
  });
});
