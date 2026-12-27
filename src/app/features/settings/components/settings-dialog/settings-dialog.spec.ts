import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';

import { DataStore } from '../../../../data/data-store';
import { DEFAULT_ALERT_SETTINGS } from '../../../../data/settings/alert-settings';
import { AlertSettings, EditorSettings, TerminalSettings, Theme } from '../../../../data/models';
import { LanguageInstalls } from '../../logic/language-installs';
import { ThemeApplier } from '../../../../shared/theme/theme-applier';
import { AgentAvailability } from '../../../terminals/logic/agent-availability';
import { SettingsDialog, SettingsSection } from './settings-dialog';

vi.mock('@tauri-apps/api/app', () => ({
  getName: () => Promise.resolve('Nitu'),
  getVersion: () => Promise.resolve('1.2.3'),
}));

describe('SettingsDialog', () => {
  beforeAll(() => {
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
      this.open = true;
    };
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
      this.open = false;
    };
  });

  const afterRender = (saved: boolean) => new Promise<boolean>((resolve) => setTimeout(() => resolve(saved), 20));

  afterEach(() => clearMocks());

  async function render(
    section: SettingsSection,
    saves = true,
    {
      font = 'JetBrains Mono',
      installed = ['DejaVu Sans Mono', 'Hack', 'JetBrains Mono'] as string[] | null,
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
    const alerts: Partial<AlertSettings>[] = [];
    const motion: boolean[] = [];
    const editor: Partial<EditorSettings>[] = [];
    const revealed: Element[] = [];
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
            reduceMotion: signal(false),
            editorFontSize: signal(14),
            lineWrapping: signal(true),
            tabSize: signal<number | null>(null),
            terminalFont: signal(font),
            terminalFontSize: signal(14),
            setWheelZoom: () => afterRender(saves),
            setTerminalSettings: (changes: Partial<TerminalSettings>) =>
              afterRender(terminal.push(changes) > 0 && saves),
            setReduceMotion: (enabled: boolean) => afterRender(motion.push(enabled) > 0 && saves),
            setEditorSettings: (changes: Partial<EditorSettings>) =>
              afterRender(editor.push(changes) > 0 && saves),
            setTheme: (theme: Theme) => afterRender(themes.push(theme) > 0 && saves),
            setAlerts: (changes: Partial<AlertSettings>) =>
              afterRender(alerts.push(changes) > 0 && saves),
          },
        },
        { provide: LanguageInstalls, useValue: { rows: signal([]), installed: signal(new Set()) } },
        { provide: ThemeApplier, useValue: { revealFrom: (from: Element) => revealed.push(from) } },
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

    const selects = () => [...element.querySelectorAll('select')];
    async function pick(control: HTMLSelectElement, value: string): Promise<void> {
      control.value = value;
      control.dispatchEvent(new Event('change'));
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
      motion,
      editor,
      terminal,
      revealed,
      upcoming,
      radio,
      switches,
      selects,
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

  it('saves the chosen theme', async () => {
    const { action, choose, element, themes, radio, revealed } = await render('appearance');

    await choose(radio('light'));

    expect(radio('light').checked).toBe(true);
    await choose(action('Aplicar'));

    expect(revealed.map((from) => from.textContent!.trim())).toEqual(['Aplicar']);
    expect(themes).toEqual(['light']);
    expect(element.querySelector('[role="alert"]')).toBeNull();
  });

  it('keeps the chosen theme and says so when it cannot be saved', async () => {
    const { action, choose, element, radio } = await render('appearance', false);

    await choose(radio('light'));
    await choose(action('Aplicar'));

    expect(radio('light').checked).toBe(true);
    expect(element.textContent).toContain('No se ha podido guardar el ajuste.');
  });

  it('closes at once without changes and asks when there are some', async () => {
    const { action, choose, fixture, radio, themes } = await render('appearance');
    let closed = 0;
    fixture.componentInstance.closed.subscribe(() => closed++);
    const close = () => fixture.nativeElement.querySelector('button[aria-label="Cerrar"]') as HTMLButtonElement;

    await choose(close());
    expect(closed).toBe(1);

    await choose(radio('light'));
    await choose(close());
    expect(closed).toBe(1);
    await choose(action('Seguir editando'));
    await choose(close());
    await choose(action('Salir sin guardar'));

    expect(closed).toBe(2);
    expect(themes).toEqual([]);
  });

  it('applies and closes on accept', async () => {
    const { action, choose, fixture, radio, themes } = await render('appearance');
    let closed = 0;
    fixture.componentInstance.closed.subscribe(() => closed++);

    await choose(radio('light'));
    await choose(action('Aceptar'));

    expect(themes).toEqual(['light']);
    expect(closed).toBe(1);
  });

  it('saves the reduced animations', async () => {
    const { action, choose, motion, switches } = await render('appearance');

    await choose(switches()[1]);

    expect(switches()[1].checked).toBe(true);
    await choose(action('Aplicar'));

    expect(motion).toEqual([true]);
  });

  it('shows a sample of code at the chosen size', async () => {
    const { pick, element, selects } = await render('editor');
    const sample = element.querySelector<HTMLElement>('.c-code-sample')!;

    await pick(selects()[0], '20');

    expect(sample.textContent).toBe('export function hola(nombre) {\n  return `Hola, ${nombre}`;\n}');
    expect(sample.style.getPropertyValue('--code-sample-font-size')).toBe('var(--nt-sys-font-size-6)');
  });

  it('saves the editor settings', async () => {
    const { action, choose, pick, editor, switches, selects } = await render('editor');
    expect(selects().map((select) => select.value)).toEqual(['14', '']);

    await pick(selects()[0], '18');
    await choose(switches()[0]);
    await pick(selects()[1], '8');
    await pick(selects()[1], '');

    expect(selects()[0].value).toBe('18');
    expect(switches()[0].checked).toBe(false);
    await choose(action('Aplicar'));

    expect(editor).toEqual([{ fontSize: 18 }, { lineWrapping: false }]);
  });

  const options = (select: HTMLSelectElement) => [...select.options].map((option) => option.text);

  it('lists JetBrains Mono first and only once, then the installed fonts', async () => {
    const { selects } = await render('terminals');

    expect(options(selects()[0])).toEqual(['JetBrains Mono', 'DejaVu Sans Mono', 'Hack']);
    expect(selects().map((select) => select.value)).toEqual(['JetBrains Mono', '14']);
  });

  it('keeps in the list a chosen font that is no longer installed', async () => {
    const { selects } = await render('terminals', true, { font: 'Fira Code' });

    expect(options(selects()[0])).toEqual([
      'JetBrains Mono',
      'Fira Code (No instalada)',
      'DejaVu Sans Mono',
      'Hack',
    ]);
    expect(selects()[0].value).toBe('Fira Code');
  });

  it('says that the fonts cannot be read and keeps the chosen one', async () => {
    const { element, selects } = await render('terminals', true, { font: 'Hack', installed: null });

    expect(options(selects()[0])).toEqual(['JetBrains Mono', 'Hack']);
    expect(selects()[0].value).toBe('Hack');
    expect(element.textContent).toContain('No se han podido leer las letras instaladas.');
  });

  it('saves the terminal font and its size', async () => {
    const { action, choose, pick, terminal, selects } = await render('terminals');

    await pick(selects()[0], 'Hack');
    await pick(selects()[1], '20');

    expect(selects().map((select) => select.value)).toEqual(['Hack', '20']);
    await choose(action('Aplicar'));

    expect(terminal).toEqual([{ font: 'Hack' }, { fontSize: 20 }]);
  });

  it('says that a notification setting cannot be saved', async () => {
    const { action, choose, element, switches } = await render('alerts', false);

    await choose(switches()[0]);
    await choose(action('Aplicar'));

    expect(element.textContent).toContain('No se ha podido guardar el ajuste.');
  });

  it.each<[SettingsSection, string[]]>([
    ['agents', ['ChatGPT', 'Copilot', 'GLM']],
    ['shortcuts', ['Cambiar los atajos']],
    ['about', ['Buscar actualizaciones']],
  ])('disables what is still to come in %s', async (section, names) => {
    const { upcoming } = await render(section);

    expect(upcoming()).toEqual(names.map((name) => ({ text: `${name}Próximamente`, disabled: true })));
  });
});
