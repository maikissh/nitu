import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';

import { DataStore } from '../../../../data/data-store';
import { DEFAULT_ALERT_SETTINGS } from '../../../../data/settings/alerts/alert-settings';
import { ShortcutChanges } from '../../../../data/settings/shortcuts/shortcut-settings';
import { SHORTCUTS } from '../../../../data/values/shortcuts/default-shortcuts';
import { AlertSettings, EditorSettings, Locale, SpellingLanguage, TerminalSettings, Theme, TrayIcon } from '../../../../data/models';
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
      spellCheck = true,
      spellingLanguage = null as SpellingLanguage | null,
      ownWords = [] as string[],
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
    const withoutGit: boolean[] = [];
    const editor: Partial<EditorSettings>[] = [];
    const removedWords: string[] = [];
    const shortcutChanges: ShortcutChanges[] = [];
    const appLocale = signal<Locale>('es');
    const chosenSpellingLanguage = signal(spellingLanguage);
    const words = signal<readonly string[]>(ownWords);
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
            openWithoutGitUnasked: signal(false),
            setOpenWithoutGitUnasked: (unasked: boolean) => afterRender(withoutGit.push(unasked) > 0 && saves),
            reduceMotion: signal(false),
            trayIcon: signal(trayIcon),
            shortcuts: signal(SHORTCUTS),
            customShortcuts: signal({}),
            setShortcuts: (changes: ShortcutChanges) => afterRender(shortcutChanges.push(changes) > 0 && saves),
            editorFontSize: signal(14),
            lineWrapping: signal(true),
            tabSize: signal<number | null>(null),
            spellCheck: signal(spellCheck),
            spellingLanguage: computed(() => chosenSpellingLanguage() ?? appLocale()),
            ownWords: words,
            removeOwnWord: (word: string) => {
              if (saves) {
                words.update((all) => all.filter((own) => own !== word));
              }
              return afterRender(removedWords.push(word) > 0 && saves);
            },
            terminalFont: signal(font),
            terminalFontSize: signal(14),
            setLocale: (next: Locale) => {
              if (saves) {
                useLocale(next);
                appLocale.set(next);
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
      withoutGit,
      editor,
      removedWords,
      terminal,
      shortcutChanges,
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
    expect(element.textContent).toContain('Wheel zoom');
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

  it('keeps the focus in the window after applying and after going back to editing', async () => {
    const { action, choose, element, switches } = await render('editor');
    document.body.append(element);

    await choose(switches()[0]);
    action('Aplicar').focus();
    await choose(action('Aplicar'));
    expect(document.activeElement).toBe(action('Aceptar'));

    await choose(switches()[0]);
    const close = element.querySelector<HTMLButtonElement>('.dialog__header button')!;
    close.focus();
    await choose(close);
    await choose(action('Seguir editando'));
    expect(document.activeElement).toBe(close);
    element.remove();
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

  it.each(['Aplicar', 'Aceptar'])('saves with «%s» whether to ask on opening a folder without Git', async (button) => {
    const { action, choose, element, switches, withoutGit } = await render('projects');
    expect(element.textContent).toContain('Preguntar al abrir una carpeta sin Git');
    expect(switches()[1].checked).toBe(true);

    await choose(switches()[1]);

    expect(switches()[1].checked).toBe(false);
    expect(withoutGit).toEqual([]);
    await choose(action(button));

    expect(withoutGit).toEqual([true]);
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
    expect(values()).toEqual(['14 px', 'Predeterminada', 'Español']);

    await pick(selects()[0], '18 px');
    await choose(switches()[0]);
    await pick(selects()[1], '8');
    await pick(selects()[1], 'Predeterminada');

    expect(values()[0]).toBe('18 px');
    expect(switches()[0].checked).toBe(false);
    await choose(action('Aplicar'));

    expect(editor).toEqual([{ fontSize: 18 }, { lineWrapping: false }]);
  });

  it('saves the spelling settings when applied', async () => {
    const { action, choose, pick, editor, switches, selects, options } = await render('editor');
    expect(switches()[1].checked).toBe(true);
    expect(await options(selects()[2])).toEqual(['Español', 'Inglés', 'Los dos']);

    await pick(selects()[2], 'Los dos');
    await choose(switches()[1]);
    expect(selects()[2].disabled).toBe(true);
    expect(editor).toEqual([]);
    await choose(action('Aplicar'));

    expect(editor).toEqual([{ spellingLanguage: 'both' }, { spellCheck: false }]);
  });

  it('keeps following the language of the app when the shown one is chosen', async () => {
    const { action, pick, selects } = await render('editor');

    await pick(selects()[2], 'Español');
    expect(action('Aplicar').disabled).toBe(true);
    await pick(selects()[2], 'Inglés');
    await pick(selects()[2], 'Español');

    expect(action('Aplicar').disabled).toBe(true);
  });

  it('shows the language of the app until another is chosen', async () => {
    const { fixture, element, pick, selects, values } = await render('appearance');
    const open = async (index: number) => {
      element.querySelectorAll<HTMLButtonElement>('nav button')[index].click();
      await fixture.whenStable();
    };

    await pick(selects()[0], 'English');
    await open(1);
    expect(values()[2]).toBe('English');

    await pick(selects()[2], 'Spanish');
    await open(0);
    await pick(selects()[0], 'Español');
    await pick(selects()[0], 'English');
    await open(1);

    expect(values()[2]).toBe('Spanish');
  });

  it('shows no own words when there are none', async () => {
    const { element } = await render('editor');

    expect(element.textContent).not.toContain('Mis palabras');
  });

  it('removes several own words when applied', async () => {
    const { action, choose, element, removedWords } = await render('editor', true, {
      ownWords: ['Nitu', 'tauri', 'zsh'],
    });
    const remove = (word: string) => element.querySelector<HTMLButtonElement>(`button[aria-label="Quitar «${word}»"]`)!;

    await choose(remove('Nitu'));
    await choose(remove('zsh'));
    expect(remove('Nitu')).toBeNull();
    expect(removedWords).toEqual([]);
    await choose(action('Aplicar'));

    expect(removedWords).toEqual(['Nitu', 'zsh']);
    expect(remove('tauri')).not.toBeNull();
    expect(action('Aplicar').disabled).toBe(true);
  });

  it('keeps the focus in the dialog when an own word is removed', async () => {
    const { choose, element } = await render('editor', true, { ownWords: ['Nitu', 'tauri', 'zsh'] });
    const remove = (word: string) => element.querySelector<HTMLButtonElement>(`button[aria-label="Quitar «${word}»"]`)!;

    await choose(remove('tauri'));
    expect(document.activeElement).toBe(remove('zsh'));
    await choose(remove('zsh'));
    expect(document.activeElement).toBe(remove('Nitu'));
    await choose(remove('Nitu'));
    expect(document.activeElement?.closest('.c-setting-row')!.textContent).toContain('Revisar la ortografía');
  });

  it('hides the own words once the last one is removed and keeps it if it cannot be saved', async () => {
    const { action, choose, element, removedWords } = await render('editor', false, { ownWords: ['Nitu'] });

    await choose(element.querySelector<HTMLButtonElement>('button[aria-label="Quitar «Nitu»"]')!);
    expect(element.textContent).not.toContain('Mis palabras');
    await choose(action('Aplicar'));

    expect(removedWords).toEqual(['Nitu']);
    expect(element.querySelector('[role="alert"]')!.textContent).toContain('No se ha podido guardar');
    expect(action('Aplicar').disabled).toBe(false);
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
      'icons/tray/normal.png',
      'icons/tray/logo-white.png',
      'icons/tray/logo-green.png',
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

  it.each(['Aplicar', 'Aceptar'])('saves the changed shortcuts together with «%s»', async (button) => {
    const { action, choose, element, shortcutChanges } = await render('shortcuts');
    const keys = (name: string) => element.querySelector<HTMLButtonElement>(`button[aria-label^="${name}:"]`)!;
    const type = async (name: string, key: string) => {
      await choose(keys(name));
      keys(name).dispatchEvent(new KeyboardEvent('keydown', { key, ctrlKey: true, bubbles: true }));
    };
    expect(element.textContent).not.toContain('Próximamente');
    expect(action('Aplicar').disabled).toBe(true);

    await type('Guardar', 'k');
    await type('Nueva terminal', 'j');

    expect(shortcutChanges).toEqual([]);
    await choose(action(button));

    expect(shortcutChanges).toEqual([{ save: ['Ctrl', 'K'], 'new-terminal': ['Ctrl', 'J'] }]);
  });

  it('asks before leaving with a changed shortcut and keeps open on Escape while waiting', async () => {
    const { action, choose, element, fixture, shortcutChanges } = await render('shortcuts');
    let closed = 0;
    fixture.componentInstance.closed.subscribe(() => closed++);
    const keys = () => element.querySelector<HTMLButtonElement>('button[aria-label^="Guardar:"]')!;
    const press = (key: string, ctrlKey = false) => {
      const event = new KeyboardEvent('keydown', { key, ctrlKey, bubbles: true, cancelable: true });
      keys().dispatchEvent(event);
      return event;
    };

    await choose(keys());
    expect(press('Escape').defaultPrevented).toBe(true);
    await choose(keys());
    press('k', true);
    await choose(element.querySelector<HTMLButtonElement>('button[aria-label="Cerrar"]')!);

    expect(closed).toBe(0);
    expect(action('Salir sin guardar')).not.toBeUndefined();
    expect(shortcutChanges).toEqual([]);
  });
});
