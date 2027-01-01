import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SettingsStore } from '../../../../data/store/settings-store';
import { LanguageId } from '../../../../data/models';
import { LANGUAGES } from '../../../../data/settings/languages/languages';
import { LANGUAGE_CATALOG, LanguageInstalls } from '../../logic/language-installs';
import { LanguagesChoice } from './languages-choice';

describe('LanguagesChoice', () => {
  const catalog = LANGUAGES.filter(({ id }) => id === 'typescript' || id === 'angular').map(
    (language) => ({ ...language, available: true }),
  );
  let installed: LanguageId[][];
  let answered: number;
  let finished: number;
  let fixture: ComponentFixture<LanguagesChoice>;
  let element: HTMLElement;

  beforeEach(async () => {
    installed = [];
    answered = 0;
    finished = 0;
    HTMLDialogElement.prototype.showModal = () => undefined;
    TestBed.configureTestingModule({
      providers: [
        { provide: LANGUAGE_CATALOG, useValue: catalog },
        { provide: SettingsStore, useValue: { setLanguagesChosen: async () => ++answered > 0 } },
        {
          provide: LanguageInstalls,
          useValue: {
            offered: catalog,
            installInBackground: async (ids: LanguageId[]) => void installed.push(ids),
          },
        },
      ],
    });
    fixture = TestBed.createComponent(LanguagesChoice);
    fixture.componentInstance.finished.subscribe(() => (finished += 1));
    element = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  const boxes = () => [...element.querySelectorAll('input')];
  const question = () => element.querySelector('nt-language-question');

  async function press(label: string): Promise<void> {
    [...element.querySelectorAll('button')]
      .find((button) => button.textContent!.trim() === label)!
      .click();
    await fixture.whenStable();
  }

  async function toggle(index: number): Promise<void> {
    boxes()[index].click();
    await fixture.whenStable();
  }

  it('starts with nothing checked and installs nothing when skipped', async () => {
    expect(boxes().map((box) => box.checked)).toEqual([false]);

    await toggle(0);
    await press('Saltar');

    expect([answered, finished, installed]).toEqual([1, 1, []]);
  });

  it('keeps the rest behind «Ver todos»', async () => {
    expect(boxes()).toHaveLength(1);
    expect(element.textContent).not.toContain('Lenguajes');
    await press('Ver todos');
    expect(boxes()).toHaveLength(2);
    expect(element.textContent).toContain('Lenguajes');
  });

  it('asks before bringing what a framework needs', async () => {
    await press('Ver todos');
    await toggle(1);
    expect(question()!.textContent).toContain('Angular necesita TypeScript. ¿Activarlo también?');
    expect(boxes().map((box) => box.checked)).toEqual([false, false]);
    expect(question()!.getAttribute('role')).toBe('alertdialog');

    await press('Cancelar');
    expect(question()).toBeNull();

    await toggle(1);
    await press('Activar');
    expect(boxes().map((box) => box.checked)).toEqual([true, true]);
    await press('Continuar');

    expect(installed).toEqual([['typescript', 'angular']]);
  });

  it('asks before taking both away', async () => {
    await press('Ver todos');
    await toggle(1);
    await press('Activar');

    await toggle(0);
    expect(question()!.textContent).toContain('¿Quitar los dos?');
    expect(boxes().map((box) => box.checked)).toEqual([true, true]);
    await press('Quitar');

    expect(boxes().map((box) => box.checked)).toEqual([false, false]);
  });
});
