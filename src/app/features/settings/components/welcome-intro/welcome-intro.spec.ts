import { TestBed } from '@angular/core/testing';

import { DataStore } from '../../../../data/data-store';
import { Locale } from '../../../../data/models';
import { useLocale } from '../../../../texts/texts';
import { WelcomeIntro } from './welcome-intro';

describe('WelcomeIntro', () => {
  let saved: Locale[];
  let works: boolean;

  beforeEach(() => {
    saved = [];
    works = true;
    HTMLDialogElement.prototype.showModal = () => undefined;
    TestBed.configureTestingModule({
      providers: [
        {
          provide: DataStore,
          useValue: {
            reduceMotion: () => true,
            setLocale: async (next: Locale) => {
              saved.push(next);
              if (works) {
                useLocale(next);
              }
              return works;
            },
          },
        },
      ],
    });
    useLocale('en');
  });

  afterEach(() => useLocale('es'));

  async function render() {
    const fixture = TestBed.createComponent(WelcomeIntro);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const radios = () => [...element.querySelectorAll<HTMLInputElement>('input[type="radio"]')];
    const choose = async (index: number) => {
      radios()[index].click();
      await fixture.whenStable();
    };
    return { element, radios, choose };
  }

  it('changes the whole screen and saves when the other language is chosen', async () => {
    const { element, radios, choose } = await render();
    expect(element.textContent).toContain('Welcome to');
    expect(radios().map((radio) => radio.checked)).toEqual([true, false]);

    await choose(1);

    expect(saved).toEqual(['es']);
    expect(element.textContent).toContain('Bienvenido a');
    expect(radios().map((radio) => radio.checked)).toEqual([false, true]);
  });

  it('warns and keeps the language marked when it cannot save', async () => {
    works = false;
    const { element, radios, choose } = await render();

    await choose(1);

    expect(radios().map((radio) => radio.checked)).toEqual([true, false]);
    expect(element.querySelector('[role="alert"]')).not.toBeNull();
  });
});
