import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { DataStore } from '../../../../data/data-store';
import { AlertSettings } from '../../../../data/models';
import { DEFAULT_ALERT_SETTINGS } from '../../../../data/settings/alerts/alert-settings';
import { SettingsDraft } from '../../logic/settings-draft';
import { AlertSettingsList } from './alert-settings-list';

describe('AlertSettingsList', () => {
  beforeAll(() => {
    HTMLElement.prototype.showPopover ??= () => undefined;
  });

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
    const selects = () => [...element.querySelectorAll<HTMLButtonElement>('nt-select button')];
    const values = () => selects().map((select) => select.textContent!.trim());
    const options = () => [...element.querySelectorAll<HTMLElement>('[role="option"]')];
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
    async function open(control: HTMLButtonElement): Promise<string[]> {
      await choose(control);
      return options().map((option) => option.textContent!.trim());
    }
    async function select(control: HTMLButtonElement, label: string): Promise<void> {
      await choose(control);
      await choose(options().find((option) => option.textContent!.trim() === label)!);
    }
    async function pick(control: HTMLInputElement, value: string): Promise<void> {
      control.value = value;
      control.dispatchEvent(new Event('input'));
      control.dispatchEvent(new Event('change'));
      await settle();
    }

    return { element, names, switches, range, selects, values, open, select, tries, choose, pick, changes, draft };
  }

  it('starts with every choice as always', async () => {
    const { names, switches, range, selects, values, open, element } = await render();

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
    expect(values()).toEqual(['Clásico', 'Clásico']);
    expect(await open(selects()[0])).toEqual([
      'Clásico',
      'Campana',
      'Gota',
      'Ascenso',
      'Suave',
      'Ninguno',
    ]);
  });

  it('saves the volume, the sounds and each notification', async () => {
    const { pick, select, choose, range, selects, switches, changes, draft, element } = await render();

    await pick(range(), '80');
    await select(selects()[0], 'Campana');
    await select(selects()[1], 'Ninguno');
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
    const { choose, switches, names, values, changes, draft } = await render({ doneSound: 'drop' });

    await choose(switches()[1]);
    await draft.apply();

    expect(changes).toEqual([{ sameSound: true }]);
    expect(names().slice(0, 4)).toEqual(['Sonidos', 'Volumen', 'El mismo sonido para todo', 'Sonido']);
    expect(values()).toEqual(['Gota']);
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
