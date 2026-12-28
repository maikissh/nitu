import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { DataStore } from '../../../../data/data-store';
import { LanguageId } from '../../../../data/models';
import { LANGUAGES } from '../../../../data/settings/languages/languages';
import { LANGUAGE_CATALOG, LanguageInstalls, LanguageRow } from '../../logic/language-installs';
import { LanguageSettingsList } from './language-settings-list';

describe('LanguageSettingsList', () => {
  const catalog = LANGUAGES.filter(({ id }) => id === 'typescript' || id === 'angular').map(
    (language) => ({ ...language, available: true }),
  );
  const row = (index: number, changes: Partial<LanguageRow>): LanguageRow => ({
    ...catalog[index],
    status: 'missing',
    updatable: false,
    failure: null,
    ...changes,
  });

  async function render(rows: LanguageRow[]) {
    const done: [string, LanguageId[]][] = [];
    const installed = new Set(rows.filter((each) => each.status === 'installed').map(({ id }) => id));
    const asking = signal(true);
    TestBed.configureTestingModule({
      providers: [
        { provide: LANGUAGE_CATALOG, useValue: catalog },
        {
          provide: DataStore,
          useValue: {
            askErrorCheck: asking,
            setAskErrorCheck: async (ask: boolean) => (asking.set(ask), true),
          },
        },
        {
          provide: LanguageInstalls,
          useValue: {
            rows: signal(rows),
            installed: signal(installed),
            install: async (ids: LanguageId[]) => void done.push(['install', ids]),
            uninstall: async (ids: LanguageId[]) => void done.push(['uninstall', ids]),
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(LanguageSettingsList);
    const element = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
    const press = async (label: string) => {
      [...element.querySelectorAll('button')]
        .find((button) => (button.getAttribute('aria-label') ?? button.textContent!.trim()) === label)!
        .click();
      await fixture.whenStable();
    };
    return { element, press, done, asking, fixture };
  }

  it('asks at the bottom before installing what another one needs', async () => {
    const { element, press, done } = await render([row(0, {}), row(1, {})]);

    await press('Instalar Angular');
    expect(element.textContent).toContain('Angular necesita TypeScript. ¿Activarlo también?');
    expect(done).toEqual([]);
    await press('Activar');

    expect(done).toEqual([['install', ['typescript', 'angular']]]);
  });

  it('offers to remove both, and says what failed or can be updated', async () => {
    const { element, press, done } = await render([
      row(0, { status: 'installed', updatable: true }),
      row(1, { status: 'installed', failure: 'No se encuentra npm.' }),
    ]);

    expect(element.textContent).toContain('Actualizar');
    expect(element.querySelector('[role="alert"]')!.textContent).toContain('No se encuentra npm.');
    await press('Desinstalar TypeScript');
    expect(element.textContent).toContain('¿Desinstalar los dos?');
    await press('Desinstalar');

    expect(done).toEqual([['uninstall', ['typescript', 'angular']]]);
  });

  it('stops asking for each project at once', async () => {
    const { element, asking, fixture } = await render([row(0, {})]);

    element.querySelector<HTMLInputElement>('input[role="switch"]')!.click();
    await fixture.whenStable();

    expect(asking()).toBe(false);
  });
});
