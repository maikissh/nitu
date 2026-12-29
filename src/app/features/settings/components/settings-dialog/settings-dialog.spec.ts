import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';

import { DataStore } from '../../../../data/data-store';
import { DEFAULT_ALERT_SETTINGS } from '../../../../data/settings/alerts/alert-settings';
import { AlertSettings, EditorSettings, Locale, TerminalSettings, Theme, TrayIcon } from '../../../../data/models';
import { LanguageInstalls } from '../../logic/language-installs';
import { ThemeApplier } from '../../../../shared/theme/theme-applier';
import { useLocale } from '../../../../texts/texts';
import { AgentAvailability } from '../../../terminals/logic/agent-availability';
import { SettingsDialog, SettingsSection } from './settings-dialog';

vi.mock('@tauri-apps/api/app', () => ({
  getName: () => Promise.resolve('Nitu'),
  getVersion: () => Promise.resolve('1.2.3'),
}));

describe('SettingsDialog', () => {
  beforeAll(() => {
    HTMLElement.prototype.showPopover ??= () => undefined;
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
      this.open = true;
    };
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
      this.open = false;
    };
  });

  const afterRender = (saved: boolean) => new Promise<boolean>((resolve) => setTimeout(() => resolve(saved), 20));

  afterEach(() => {
    clearMocks();
    useLocale('es');
  });

  async function render(
    section: SettingsSection,
    saves = true,
    {
      font = 'JetBrains Mono',
      installed = ['DejaVu Sans Mono', 'Hack', 'JetBrains Mono'] as string[] | null,
      trayIcon = 'logo-white' as TrayIcon,
    } = {},
  ) {
    const terminal: Partial<TerminalSettings>[] = [];
    mockIPC((command) => {
      if (command !== 'list_monospace_fonts') {
        return null;
      }
      if (!installed) {
        throw 'no se puede';
      }
      return installed;
    });
    const themes: Theme[] = [];
    const revealed: Element[] = [];
    const locales: Locale[] = [];
    const alerts: Partial<AlertSettings>[] = [];
    const motion: boolean[] = [];
    const trayIcons: TrayIcon[] = [];
    const editor: Partial<EditorSettings>[] = [];
    TestBed.configureTestingModule({
      providers: [
        {
          provide: DataStore,
          useValue: {
            theme: signal<Theme>('dark'),
            zoom: signal(1),
            wheelZoom: signal(false),
            alerts: signal({ ...DEFAULT_ALERT_SETTINGS }),
            agentSettings: signal({}),
            projects: signal([]),
            askErrorCheck: signal(true),
            removeProjectUnasked: signal(false),
            closePinnedUnasked: signal(false),
            reduceMotion: signal(false),
            trayIcon: signal(trayIcon),
            editorFontSize: signal(14),
            lineWrapping: signal(true),
            tabSize: signal<number | null>(null),
            terminalFont: signal(font),
            terminalFontSize: signal(14),
            setLocale: (next: Locale) => {
              if (saves) {
                useLocale(next);
              }
              return afterRender(locales.push(next) > 0 && saves);
            },
            setWheelZoom: () => afterRender(saves),
            setTerminalSettings: (changes: Partial<TerminalSettings>) =>
              afterRender(terminal.push(changes) > 0 && saves),
            setReduceMotion: (enabled: boolean) => afterRender(motion.push(enabled) > 0 && saves),
            setTrayIcon: (icon: TrayIcon) => afterRender(trayIcons.push(icon) > 0 && saves),
            setEditorSettings: (changes: Partial<EditorSettings>) =>
              afterRender(editor.push(changes) > 0 && saves),
            setTheme: (theme: Theme) => afterRender(themes.push(theme) > 0 && saves),
            setAlerts: (changes: Partial<AlertSettings>) =>
              afterRender(alerts.push(changes) > 0 && saves),
          },
        },
        {
          provide: ThemeApplier,
          useValue: { revealFrom: (from: Element) => revealed.push(from) },
        },
        { provide: LanguageInstalls, useValue: { rows: signal([]), installed: signal(new Set()) } },
        {
          provide: AgentAvailability,
          useValue: { installed: signal(null), refresh: () => Promise.resolve() },
        },
      ],
    });
    const fixture = TestBed.createComponent(SettingsDialog);
    fixture.componentRef.setInput('initialSection', section);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const upcoming = () =>
      [...element.querySelectorAll<HTMLButtonElement>('button[ntUpcomingSetting]')].map((button) => ({
        text: button.textContent!.trim(),
        disabled: button.disabled,
      }));
    const radio = (value: Theme) => element.querySelector<HTMLInputElement>(`input[value="${value}"]`)!;
    const switches = () => [...element.querySelectorAll<HTMLInputElement>('input[role="switch"]')];
    const action = (name: string) =>
      [...element.querySelectorAll('button')].find((button) => button.textContent!.trim() === name)!;
    async function choose(control: HTMLElement): Promise<void> {
      control.click();
      await fixture.whenStable();
      await new Promise((resolve) => setTimeout(resolve, 40));
      await fixture.whenStable();
    }

    const selects = () => [...element.querySelectorAll<HTMLButtonElement>('nt-select button')];
    const values = () => selects().map((select) => select.textContent!.trim());
    async function open(control: HTMLButtonElement): Promise<HTMLElement[]> {
      control.click();
      await fixture.whenStable();
      return [...control.parentElement!.querySelectorAll<HTMLElement>('[role="option"]')];
    }
    async function options(control: HTMLButtonElement): Promise<string[]> {
      const labels = (await open(control)).map((option) => option.textContent!.trim());
      await open(control);
      return labels;
    }
    async function pick(control: HTMLButtonElement, label: string): Promise<void> {
      (await open(control)).find((option) => option.textContent!.trim() === label)!.click();
      await fixture.whenStable();
      await new Promise((resolve) => setTimeout(resolve, 40));
      await fixture.whenStable();
    }

    return {
      action,
      choose,
      pick,
      fixture,
      element,
      themes,
      revealed,
      locales,
      motion,
      trayIcons,
      editor,
      terminal,
      upcoming,
      radio,
      switches,
      selects,
      values,
      options,
    };
  }

  it('shows each section under its name', async () => {
    const { fixture, element } = await render('appearance');
    const sections = [...element.querySelectorAll<HTMLButtonElement>('nav button')];
    const titles: string[] = [];

    for (const section of sections) {
      section.click();
      await fixture.whenStable();
      titles.push(element.querySelector('h3')!.textContent!.trim());
    }

    expect(titles).toEqual(['Apariencia', 'Editor', 'Terminales', 'Agentes', 'Lenguajes', 'Notificaciones', 'Proyectos', 'Atajos', 'Acerca de']);
  });

  it('emits closed from the close button', async () => {
    const { fixture, element } = await render('appearance');
    let closed = 0;
    fixture.componentInstance.closed.subscribe(() => closed++);

    element.querySelector<HTMLButtonElement>('button[aria-label="Cerrar"]')!.click();

    expect(closed).toBe(1);
  });

  it('offers the language first and changes every text at once', async () => {
    const { pick, element, locales, selects, values, action } = await render('appearance');
    expect(element.querySelector('.settings-dialog__page nt-select')).toBe(selects()[0].parentElement);
    expect(values()).toEqual(['Español']);

    await pick(selects()[0], 'English');

    expect(locales).toEqual(['en']);
    expect(element.querySelector('h2')!.textContent!.trim()).toBe('Settings');
    expect(element.querySelector('h3')!.textContent!.trim()).toBe('Appearance');
    expect([...element.querySelectorAll('nav button')].map((button) => button.textContent!.trim())).toContain('Shortcuts');
    expect(element.textContent).toContain('100%');
    expect(action('Apply')).toBeUndefined();
  });

  it('saves the chosen theme at once, without «Aplicar»', async () => {
    const { action, choose, element, themes, radio, revealed } = await render('appearance');

    await choose(radio('light'));

    expect(themes).toEqual(['light']);
    expect(revealed).toEqual([radio('light').closest('label')]);
    expect(action('Aplicar')).toBeUndefined();
    expect(element.querySelector('[role="alert"]')).toBeNull();
  });

  it('says that the theme cannot be saved', async () => {
    const { choose, element, radio } = await render('appearance', false);

    await choose(radio('light'));

    expect(element.textContent).toContain('No se ha podido guardar el ajuste.');
  });

  it('closes at once without changes and asks when there are some', async () => {
    const { action, choose, fixture, switches, editor } = await render('editor');
    let closed = 0;
    fixture.componentInstance.closed.subscribe(() => closed++);
    const close = () => fixture.nativeElement.querySelector('button[aria-label="Cerrar"]') as HTMLButtonElement;

    await choose(close());
    expect(closed).toBe(1);

    await choose(switches()[0]);
    await choose(close());
    expect(closed).toBe(1);
    await choose(action('Seguir editando'));
    await choose(close());
    await choose(action('Salir sin guardar'));

    expect(closed).toBe(2);
    expect(editor).toEqual([]);
  });

  it('applies and closes on accept', async () => {
    const { action, choose, fixture, switches, editor } = await render('editor');
    let closed = 0;
    fixture.componentInstance.closed.subscribe(() => closed++);

    await choose(switches()[0]);
    await choose(action('Aceptar'));

    expect(editor).toEqual([{ lineWrapping: false }]);
    expect(closed).toBe(1);
  });

  it('has no «Aplicar» in «Acerca de» and keeps the pending changes for «Aceptar»', async () => {
    const { action, choose, fixture, switches, editor } = await render('editor');
    let closed = 0;
    fixture.componentInstance.closed.subscribe(() => closed++);

    await choose(switches()[0]);
    await choose(action('Acerca de'));

    expect(action('Aplicar')).toBeUndefined();
    expect(editor).toEqual([]);

    await choose(action('Aceptar'));

    expect(editor).toEqual([{ lineWrapping: false }]);
    expect(closed).toBe(1);
  });

  it.each<SettingsSection>(['appearance', 'about'])('has no buttons below %s with nothing to accept', async (section) => {
    const { action } = await render(section);

    expect(action('Aceptar')).toBeUndefined();
    expect(action('Aplicar')).toBeUndefined();
  });

  it('saves the reduced animations at once', async () => {
    const { choose, motion, switches } = await render('appearance');

    await choose(switches()[1]);

    expect(motion).toEqual([true]);
  });

  it('shows a sample of code at the chosen size', async () => {
    const { pick, element, selects } = await render('editor');
    const sample = element.querySelector<HTMLElement>('.c-code-sample')!;

    await pick(selects()[0], '20 px');

    expect(sample.textContent).toBe('export function hola(nombre) {\n  return `Hola, ${nombre}`;\n}');
    expect(sample.style.getPropertyValue('--code-sample-font-size')).toBe('var(--nt-sys-font-size-6)');
  });

  it('saves the editor settings', async () => {
    const { action, choose, pick, editor, switches, selects, values } = await render('editor');
    expect(values()).toEqual(['14 px', 'Predeterminada']);

    await pick(selects()[0], '18 px');
    await choose(switches()[0]);
    await pick(selects()[1], '8');
    await pick(selects()[1], 'Predeterminada');

    expect(values()[0]).toBe('18 px');
    expect(switches()[0].checked).toBe(false);
    await choose(action('Aplicar'));

    expect(editor).toEqual([{ fontSize: 18 }, { lineWrapping: false }]);
  });

  it('lists JetBrains Mono first and only once, then the installed fonts', async () => {
    const { selects, values, options } = await render('terminals');

    expect(await options(selects()[0])).toEqual(['JetBrains Mono', 'DejaVu Sans Mono', 'Hack']);
    expect(values()).toEqual(['JetBrains Mono', '14 px']);
  });

  it('keeps in the list a chosen font that is no longer installed', async () => {
    const { selects, values, options } = await render('terminals', true, { font: 'Fira Code' });

    expect(await options(selects()[0])).toEqual([
      'JetBrains Mono',
      'Fira Code (No instalada)',
      'DejaVu Sans Mono',
      'Hack',
    ]);
    expect(values()[0]).toBe('Fira Code (No instalada)');
  });

  it('says that the fonts cannot be read and keeps the chosen one', async () => {
    const { element, selects, values, options } = await render('terminals', true, { font: 'Hack', installed: null });

    expect(await options(selects()[0])).toEqual(['JetBrains Mono', 'Hack']);
    expect(values()[0]).toBe('Hack');
    expect(element.textContent).toContain('No se han podido leer las letras instaladas.');
  });

  it('saves the terminal font and its size', async () => {
    const { action, choose, pick, terminal, selects, values } = await render('terminals');

    await pick(selects()[0], 'Hack');
    await pick(selects()[1], '20 px');

    expect(values()).toEqual(['Hack', '20 px']);
    await choose(action('Aplicar'));

    expect(terminal).toEqual([{ font: 'Hack' }, { fontSize: 20 }]);
  });

  const trayRadios = (element: HTMLElement) => [
    ...element.querySelectorAll<HTMLInputElement>('input[name="tray-icon"]'),
  ];

  it('shows every tray icon at the end, with the saved one chosen', async () => {
    const { element } = await render('appearance', true, { trayIcon: 'logo-white' });
    const group = element.querySelector('[role="radiogroup"][aria-labelledby="tray-icon-name"]')!;
    const radios = trayRadios(element);

    expect(radios.map((radio) => [radio.getAttribute('aria-label'), radio.closest('label')!.title])).toEqual([
      ['Negro', 'Negro'],
      ['Blanco', 'Blanco'],
      ['Verde', 'Verde'],
    ]);
    expect(group.textContent!.trim()).toBe('Icono de la bandeja');
    expect([...group.querySelectorAll('img')].map((image) => image.getAttribute('src'))).toEqual([
      'tray/normal.png',
      'tray/logo-white.png',
      'tray/logo-green.png',
    ]);
    expect(radios.map((radio) => radio.checked)).toEqual([false, true, false]);
    expect(group.nextElementSibling).toBeNull();
  });

  it('saves the tray icon at once, without «Aplicar»', async () => {
    const { action, choose, element, trayIcons } = await render('appearance');

    await choose(trayRadios(element)[2]);

    expect(trayIcons).toEqual(['logo-green']);
    expect(action('Aplicar')).toBeUndefined();
    expect(element.querySelector('[role="alert"]')).toBeNull();
  });

  it('says that the tray icon cannot be saved', async () => {
    const { choose, element } = await render('appearance', false);

    await choose(trayRadios(element)[0]);

    expect(element.textContent).toContain('No se ha podido guardar el ajuste.');
  });

  it('says that a notification setting cannot be saved', async () => {
    const { action, choose, element, switches } = await render('alerts', false);

    await choose(switches()[0]);
    await choose(action('Aplicar'));

    expect(element.textContent).toContain('No se ha podido guardar el ajuste.');
  });

  it.each<[SettingsSection, string[]]>([
    ['shortcuts', ['Cambiar los atajos']],
  ])('disables what is still to come in %s', async (section, names) => {
    const { upcoming } = await render(section);

    expect(upcoming()).toEqual(names.map((name) => ({ text: `${name}Próximamente`, disabled: true })));
  });
});
