import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';

import { Locale } from '../../../../data/models';
import { useLocale } from '../../../../texts/texts';
import { UpdateMoment, UpdateState } from '../../logic/update-state';
import { AboutSettings } from './about-settings';

const app = vi.hoisted(() => ({ fails: false }));

vi.mock('@tauri-apps/api/app', () => ({
  getName: () => (app.fails ? Promise.reject(new Error()) : Promise.resolve('Nitu Beta')),
  getVersion: () => (app.fails ? Promise.reject(new Error()) : Promise.resolve('1.2.3')),
}));

describe('AboutSettings', () => {
  afterEach(() => {
    app.fails = false;
    clearMocks();
    useLocale('es');
    vi.unstubAllGlobals();
  });

  it.each<[Locale, string]>([
    ['es', 'En Mac no se ha probado a manoCuenta los fallos en GitHub'],
    ['en', 'Not tested by hand on MacReport bugs on GitHub'],
  ])('says it is Unstable on macOS in %s', async (locale, notice) => {
    vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)' });
    const { element, opened, text } = await render(locale);
    const link = element.querySelector<HTMLAnchorElement>('a[href="https://github.com/maikissh/nitu/issues"]')!;

    expect(text(element.querySelector('.c-title'))).toBe('Nitu Beta 1.2.3 Unstable');
    expect(text(link)).toBe(notice);
    expect(link.querySelector('nt-icon')).not.toBeNull();
    link.click();
    expect(opened).toEqual(['https://github.com/maikissh/nitu/issues']);
  });

  it.each(['Mozilla/5.0 (X11; Linux x86_64)', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'])(
    'does not say it is Unstable with %s',
    async (userAgent) => {
      vi.stubGlobal('navigator', { userAgent });
      const { element } = await render();

      expect(element.textContent).not.toContain('Unstable');
      expect(element.querySelector('a[href="https://github.com/maikissh/nitu/issues"]')).toBeNull();
    },
  );

  async function render(locale: Locale = 'es') {
    useLocale(locale);
    const opened: unknown[] = [];
    mockIPC((command, args) => {
      if (command === 'open_link') {
        opened.push((args as { url: string }).url);
      }
      return null;
    });
    const fixture = TestBed.createComponent(AboutSettings);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const text = (node: Element | null) => node!.textContent!.replace(/\s+/g, ' ').trim();
    const rows = () =>
      [...element.querySelectorAll('.c-setting-row')].map((row) => [
        text(row.querySelector('.c-setting-row__name')),
        row.querySelector('.c-setting-row__value') ? text(row.querySelector('.c-setting-row__value')) : row.getAttribute('href'),
      ]);
    return { fixture, element, opened, text, rows };
  }

  it.each<[Locale, [string, string | null][]]>([
    [
      'es',
      [
        ['Actualizaciones', null],
        ['Informar de un problema', 'https://github.com/maikissh/nitu/issues/new'],
        ['Tablero de issues de Nitu', 'https://github.com/users/maikissh/projects/9'],
        ['Código en GitHub', 'https://github.com/maikissh/nitu'],
        ['Stack', 'Tauri Angular Rust'],
        ['Licencia', 'GPL 3.0'],
        ['Daniel (@maikissh)', 'https://github.com/maikissh'],
        ['Dale una estrella al proyecto', 'https://github.com/maikissh/nitu'],
      ],
    ],
    [
      'en',
      [
        ['Updates', null],
        ['Report a problem', 'https://github.com/maikissh/nitu/issues/new'],
        ['Nitu issue board', 'https://github.com/users/maikissh/projects/9'],
        ['Code on GitHub', 'https://github.com/maikissh/nitu'],
        ['Stack', 'Tauri Angular Rust'],
        ['License', 'GPL 3.0'],
        ['Daniel (@maikissh)', 'https://github.com/maikissh'],
        ['Give the project a star', 'https://github.com/maikissh/nitu'],
      ],
    ],
  ])('shows the app and every row in %s', async (locale, expected) => {
    const { element, text, rows } = await render(locale);
    const logo = element.querySelector('img')!;
    const motto = element.querySelector('.about-settings__motto')!;
    const update = element.querySelector<HTMLButtonElement>('.about-settings__update button')!;

    expect([logo.getAttribute('src'), logo.getAttribute('alt')]).toEqual(['/icons/app/logo.svg', '']);
    expect(text(element.querySelector('.c-title'))).toBe('Nitu Beta 1.2.3');
    expect([text(motto), motto.getAttribute('lang')]).toEqual(['Native IDE for Terminal Users', 'en']);
    expect([text(update), update.disabled, update.getAttribute('aria-disabled')]).toEqual([
      locale === 'es' ? 'Buscar' : 'Check',
      false,
      null,
    ]);
    expect(element.querySelector('.c-tag')).toBeNull();
    expect(rows()).toEqual(expected);
    expect(element.querySelector('.about-settings__avatar')!.getAttribute('src')).toBe('/author.jpg');
  });

  async function renderUpdate(locale: Locale = 'es') {
    const updates = {
      moment: signal<UpdateMoment>({ kind: 'unchecked' }),
      hasOpenTerminals: signal(false),
      restarting: signal(false),
      check: vi.fn(() => Promise.resolve()),
      download: vi.fn(() => Promise.resolve()),
      restart: vi.fn(() => Promise.resolve()),
    };
    TestBed.configureTestingModule({ providers: [{ provide: UpdateState, useValue: updates }] });
    const rendered = await render(locale);
    const { fixture, element, text } = rendered;
    const button = element.querySelector<HTMLButtonElement>('.about-settings__update button')!;
    const status = element.querySelector('.about-settings__update [role="status"]')!;
    const shown = () => [text(button), text(status), button.getAttribute('aria-disabled')];
    const tell = async (moment: UpdateMoment) => {
      updates.moment.set(moment);
      await fixture.whenStable();
    };
    return { ...rendered, updates, button, status, shown, tell };
  }

  const newer = { version: '1.0.1' };
  const available: UpdateMoment = { kind: 'available', selfUpdate: true, ...newer };
  const copy: UpdateMoment = { kind: 'available', selfUpdate: false, ...newer };

  it.each<[UpdateMoment, [string, string], [string, string], boolean]>([
    [{ kind: 'unchecked' }, ['Buscar', ''], ['Check', ''], false],
    [{ kind: 'checking' }, ['Buscando…', ''], ['Checking…', ''], true],
    [
      { kind: 'upToDate' },
      ['Buscar', 'Tienes la última versión'],
      ['Check', 'You have the latest version'],
      false,
    ],
    [
      { kind: 'noReleases' },
      ['Buscar', 'No se ha encontrado ninguna versión publicada'],
      ['Check', 'No published version was found'],
      false,
    ],
    [available, ['Actualizar a 1.0.1', ''], ['Update to 1.0.1', ''], false],
    [copy, ['Ver la versión 1.0.1', ''], ['View version 1.0.1', ''], false],
    [
      { kind: 'downloading', percent: 40, ...newer },
      ['Descargando… 40 %', ''],
      ['Downloading… 40%', ''],
      true,
    ],
    [{ kind: 'downloading', percent: null, ...newer }, ['Descargando…', ''], ['Downloading…', ''], true],
    [
      { kind: 'ready', ...newer },
      ['Reiniciar ahora', 'Se instalará al cerrar Nitu'],
      ['Restart now', 'It will be installed when you close Nitu'],
      false,
    ],
    [
      { kind: 'checkFailed', error: 'sin red' },
      ['Buscar', 'sin red'],
      ['Check', 'sin red'],
      false,
    ],
    [
      { kind: 'updateFailed', error: 'sin sitio' },
      ['Buscar', 'sin sitio'],
      ['Check', 'sin sitio'],
      false,
    ],
  ])('shows the update moment %o', async (moment, spanish, english, busy) => {
    const { fixture, shown, tell } = await renderUpdate();

    await tell(moment);
    expect(shown()).toEqual([...spanish, busy ? 'true' : null]);

    useLocale('en');
    await fixture.whenStable();
    expect(shown()).toEqual([...english, busy ? 'true' : null]);
  });

  it.each<[Locale, string]>([
    ['es', 'Se instalará al cerrar Nitu · Reiniciar las cerrará'],
    ['en', 'It will be installed when you close Nitu · Restarting will close your terminals'],
  ])('warns that restarting closes the open terminals in %s', async (locale, warning) => {
    const { updates, status, text, tell } = await renderUpdate(locale);
    updates.hasOpenTerminals.set(true);

    await tell({ kind: 'ready', ...newer });

    expect(text(status)).toBe(warning);
  });

  it.each<[UpdateMoment, 'check' | 'download' | 'restart']>([
    [{ kind: 'unchecked' }, 'check'],
    [{ kind: 'upToDate' }, 'check'],
    [{ kind: 'noReleases' }, 'check'],
    [{ kind: 'checkFailed', error: 'sin red' }, 'check'],
    [{ kind: 'updateFailed', error: 'sin sitio' }, 'check'],
    [available, 'download'],
    [{ kind: 'ready', ...newer }, 'restart'],
  ])('runs what the button offers in %o', async (moment, action) => {
    const { updates, button, tell, opened } = await renderUpdate();

    await tell(moment);
    button.click();

    expect([updates.check, updates.download, updates.restart].map((run) => run.mock.calls.length)).toEqual(
      ['check', 'download', 'restart'].map((name) => (name === action ? 1 : 0)),
    );
    expect(opened).toEqual([]);
  });

  it('opens the latest release in a copy that cannot update itself', async () => {
    const { updates, button, tell, opened } = await renderUpdate();

    await tell(copy);
    button.click();
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(opened).toEqual(['https://github.com/maikissh/nitu/releases/latest']);
    expect(updates.download).not.toHaveBeenCalled();
  });

  it('ignores the button while it is busy, so Nitu is not restarted twice', async () => {
    const { fixture, updates, button, shown, tell } = await renderUpdate();

    await tell({ kind: 'ready', ...newer });
    updates.restarting.set(true);
    await fixture.whenStable();
    button.click();
    expect(shown()).toEqual(['Reiniciar ahora', 'Se instalará al cerrar Nitu', 'true']);

    for (const moment of [{ kind: 'checking' }, { kind: 'downloading', percent: 1, ...newer }] as const) {
      await tell(moment);
      button.click();
    }

    expect([updates.check, updates.download, updates.restart].flatMap((run) => run.mock.calls)).toEqual([]);
  });

  it('keeps the focus and announces only the line while the button changes', async () => {
    const { element, button, status, tell } = await renderUpdate();
    document.body.append(element);
    button.focus();

    for (const moment of [
      { kind: 'checking' },
      available,
      { kind: 'downloading', percent: 40, ...newer },
      { kind: 'ready', ...newer },
    ] as const) {
      await tell(moment);
      expect(document.activeElement).toBe(button);
      expect(button.disabled).toBe(false);
      expect(element.querySelector('.about-settings__update [role="status"]')).toBe(status);
      expect(button.getAttribute('aria-label')).toBe(moment.kind === 'downloading' ? 'Descargando…' : null);
    }
    element.remove();
  });

  it('draws an icon for each technology', async () => {
    const { element } = await render();

    expect(element.querySelectorAll('.about-settings__technology nt-icon .icon__drawing')).toHaveLength(3);
  });

  it('asks for the license from its row', async () => {
    const { fixture, element } = await render();
    let asked = 0;
    fixture.componentInstance.licenseRequested.subscribe(() => asked++);

    element.querySelector<HTMLButtonElement>('button.c-setting-row[aria-haspopup="dialog"]')!.click();

    expect(asked).toBe(1);
  });

  it.each<Locale>(['es', 'en'])('opens where every link leads in %s', async (locale) => {
    const { element, opened } = await render(locale);
    const links = [...element.querySelectorAll('a')];
    const urls = [
      'https://github.com/maikissh/nitu/issues/new',
      'https://github.com/users/maikissh/projects/9',
      'https://github.com/maikissh/nitu',
      'https://github.com/maikissh',
      'https://github.com/maikissh/nitu',
    ];

    expect(links.map((link) => link.getAttribute('href'))).toEqual(urls);
    expect(links.map((link) => link.querySelector('nt-icon .icon__drawing') !== null)).toEqual([true, true, true, true, true]);
    links.forEach((link) => link.click());
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(opened).toEqual(urls);
  });

  it.each<[Locale, string]>([
    ['es', 'No disponible'],
    ['en', 'Not available'],
  ])('says when the app cannot be read in %s', async (locale, unavailable) => {
    app.fails = true;
    const { element, text } = await render(locale);

    expect(text(element.querySelector('.c-title'))).toBe(unavailable);
  });
});
