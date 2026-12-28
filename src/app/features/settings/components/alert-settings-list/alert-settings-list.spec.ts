import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { DataStore } from '../../../../data/data-store';
import { AlertSettings } from '../../../../data/models';
import { DEFAULT_ALERT_SETTINGS } from '../../../../data/settings/alerts/alert-settings';
import { SettingsDraft } from '../../logic/settings-draft';
import { AlertSettingsList } from './alert-settings-list';

describe('AlertSettingsList', () => {
  async function render(settings: Partial<AlertSettings> = {}, { saves = true } = {}) {
    const alerts = signal<AlertSettings>({ ...DEFAULT_ALERT_SETTINGS, ...settings });
    const changes: Partial<AlertSettings>[] = [];
    TestBed.configureTestingModule({
      providers: [
        SettingsDraft,
        {
          provide: DataStore,
          useValue: {
            alerts,
            setAlerts: async (change: Partial<AlertSettings>) => {
              changes.push(change);
              await new Promise((resolve) => setTimeout(resolve, 20));
              if (saves) {
                alerts.update((current) => ({ ...current, ...change }));
              }
              return saves;
            },
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(AlertSettingsList);
    const draft = TestBed.inject(SettingsDraft);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const names = () => [...element.querySelectorAll('.c-setting-row__name')].map((node) => node.textContent);
    const switches = () => [...element.querySelectorAll<HTMLInputElement>('input[role="switch"]')];
    const range = () => element.querySelector<HTMLInputElement>('input[type="range"]')!;
    const selects = () => [...element.querySelectorAll('select')];
    const tries = () => [...element.querySelectorAll<HTMLButtonElement>('button[title="Probar"]')];
    async function settle(): Promise<void> {
      await fixture.whenStable();
      await new Promise((resolve) => setTimeout(resolve, 40));
      await fixture.whenStable();
    }
    async function choose(control: HTMLElement): Promise<void> {
      control.click();
      await settle();
    }
    async function pick(control: HTMLSelectElement | HTMLInputElement, value: string): Promise<void> {
      control.value = value;
      control.dispatchEvent(new Event('input'));
      control.dispatchEvent(new Event('change'));
      await settle();
    }

    return { element, names, switches, range, selects, tries, choose, pick, changes, draft };
  }

  it('starts with every choice as always', async () => {
    const { names, switches, range, selects, element } = await render();

    expect(names()).toEqual([
      'Sonidos',
      'Volumen',
      'El mismo sonido para todo',
      'Ha terminado',
      'Tiene una pregunta',
      'Ha terminado',
      'Tiene una pregunta',
    ]);
    expect(switches().map((control) => control.checked)).toEqual([true, false, true, true]);
    expect(range().value).toBe('50');
    expect(element.textContent).toContain('50 %');
    expect(selects().map((select) => select.value)).toEqual(['classic', 'classic']);
    expect([...selects()[0].options].map((option) => option.text)).toEqual([
      'Clásico',
      'Campana',
      'Gota',
      'Ascenso',
      'Suave',
      'Ninguno',
    ]);
  });

  it('saves the volume, the sounds and each notification', async () => {
    const { pick, choose, range, selects, switches, changes, draft, element } = await render();

    await pick(range(), '80');
    await pick(selects()[0], 'bell');
    await pick(selects()[1], 'none');
    await choose(switches()[2]);
    await choose(switches()[3]);
    expect(changes).toEqual([]);
    await draft.apply();

    expect(changes).toEqual([
      { volume: 80 },
      { doneSound: 'bell' },
      { askingSound: 'none' },
      { doneNotification: false },
      { askingNotification: false },
    ]);
    expect(draft.pending()).toBe(false);
    expect(element.textContent).toContain('80 %');
  });

  it('leaves a single list with the same sound for everything', async () => {
    const { choose, switches, names, selects, changes, draft } = await render({ doneSound: 'drop' });

    await choose(switches()[1]);
    await draft.apply();

    expect(changes).toEqual([{ sameSound: true }]);
    expect(names().slice(0, 4)).toEqual(['Sonidos', 'Volumen', 'El mismo sonido para todo', 'Sonido']);
    expect(selects().map((select) => select.value)).toEqual(['drop']);
  });

  it('cannot try the sound that is none', async () => {
    const { tries } = await render({ askingSound: 'none' });

    expect(tries().map((button) => button.disabled)).toEqual([false, true]);
  });

  it('disables the volume and the sounds with the sound off, not the notifications', async () => {
    const { range, selects, tries, switches } = await render({ sound: false });

    expect(range().disabled).toBe(true);
    expect([...selects(), ...tries()].every((control) => control.disabled)).toBe(true);
    expect(switches().map((control) => control.disabled)).toEqual([false, true, false, false]);
  });
});
