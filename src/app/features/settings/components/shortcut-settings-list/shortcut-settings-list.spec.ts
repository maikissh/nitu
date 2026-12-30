import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { DataStore } from '../../../../data/data-store';
import { CustomShortcuts } from '../../../../data/models';
import { SHORTCUTS } from '../../../../data/values/shortcuts/default-shortcuts';
import { shortcutFor } from '../../../../shared/shortcuts/shortcuts';
import { SettingsDraft } from '../../logic/settings-draft';
import { ShortcutSettingsList } from './shortcut-settings-list';

describe('ShortcutSettingsList', () => {
  const save = { key: 's', code: 'KeyS', ctrlKey: true, altKey: false, shiftKey: false, metaKey: false };

  async function render(stored: CustomShortcuts = {}) {
    TestBed.configureTestingModule({
      providers: [
        SettingsDraft,
        {
          provide: DataStore,
          useValue: { customShortcuts: signal(stored), setShortcuts: () => Promise.resolve(true) },
        },
      ],
    });
    const fixture = TestBed.createComponent(ShortcutSettingsList);
    document.body.append(fixture.nativeElement);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const draft = TestBed.inject(SettingsDraft);
    const keys = (name: string) => element.querySelector<HTMLButtonElement>(`button[aria-label^="${name}:"]`)!;
    const row = (name: string) => keys(name).closest('li')!;
    const help = (name: string) => row(name).querySelector('.c-setting-row__help')?.textContent!.trim();
    const restore = (name: string) =>
      element.querySelector<HTMLButtonElement>(`button[aria-label="Restablecer «${name}»"]`);
    const restoreAll = () => element.querySelector<HTMLButtonElement>('.shortcut-settings-list__restore-all');
    const status = () => element.querySelector('[role="status"]')!.textContent!.trim();
    async function click(button: HTMLButtonElement): Promise<void> {
      button.click();
      await fixture.whenStable();
    }
    async function press(name: string, key: string, init: KeyboardEventInit = {}): Promise<KeyboardEvent> {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
      keys(name).dispatchEvent(event);
      await fixture.whenStable();
      return event;
    }
    const pending = () => draft.read('shortcuts', {});
    return { fixture, element, draft, keys, help, restore, restoreAll, status, click, press, pending };
  }

  afterEach(() => {
    document.body.textContent = '';
  });

  it('shows every shortcut in its group with its keys and no way to restore them', async () => {
    const { element, keys, restoreAll } = await render();

    expect(element.querySelectorAll('li')).toHaveLength(SHORTCUTS.length);
    expect([...element.querySelectorAll('h4')].map((title) => title.textContent)).toEqual([
      'General',
      'Buscar',
      'Pestañas y terminales',
      'Editor',
      'Panel derecho',
      'Zoom',
    ]);
    expect(keys('Abrir los ajustes').textContent!.trim()).toBe('Ctrl + ,');
    expect(keys('Guardar').textContent!.trim()).toBe('Ctrl + S');
    expect(element.querySelector('button[aria-label^="Restablecer"]')).toBeNull();
    expect(restoreAll()).toBeNull();
  });

  it('waits for the new keys and shows them as pending', async () => {
    const { draft, keys, status, click, press, pending } = await render();

    await click(keys('Guardar'));
    expect(keys('Guardar').textContent!.trim()).toBe('Pulsa las teclas');
    expect(document.activeElement).toBe(keys('Guardar'));
    expect(status()).toBe('Guardar: Pulsa las teclas');
    await press('Guardar', 'Control', { ctrlKey: true });
    expect(keys('Guardar').textContent!.trim()).toBe('Pulsa las teclas');
    await press('Guardar', 'k', { ctrlKey: true });

    expect(keys('Guardar').textContent!.trim()).toBe('Ctrl + K');
    expect(keys('Guardar').getAttribute('aria-label')).toBe('Guardar: Ctrl + K, sin aplicar');
    expect(status()).toBe('Guardar: Ctrl + K');
    expect(pending()).toEqual({ save: ['Ctrl', 'K'] });
    expect(draft.pending()).toBe(true);
  });

  it('keeps every shortcut still while it waits', async () => {
    const { fixture, keys, click, press } = await render();

    await click(keys('Guardar'));
    expect(shortcutFor(save, SHORTCUTS, 'linux')).toBeNull();
    await press('Guardar', 'Escape');
    expect(shortcutFor(save, SHORTCUTS, 'linux')?.id).toBe('save');
    await click(keys('Guardar'));
    fixture.destroy();
    expect(shortcutFor(save, SHORTCUTS, 'linux')?.id).toBe('save');
  });

  it.each(['Escape', 'blur'])('stops waiting with %s', async (way) => {
    const { keys, click, press, pending } = await render();

    await click(keys('Guardar'));
    if (way === 'blur') {
      keys('Guardar').blur();
    } else {
      expect((await press('Guardar', way)).defaultPrevented).toBe(true);
    }
    await press('Guardar', 'k', { ctrlKey: true });

    expect(keys('Guardar').textContent!.trim()).toBe('Ctrl + S');
    expect(pending()).toEqual({});
  });

  it('lets Tab leave the button', async () => {
    const { keys, click, press } = await render();
    await click(keys('Guardar'));

    expect((await press('Guardar', 'Tab')).defaultPrevented).toBe(false);
  });

  it.each<[string, string, KeyboardEventInit, string]>([
    ['Guardar', 't', { ctrlKey: true }, 'Ya lo usa «Nueva terminal»'],
    ['Guardar', 'c', { ctrlKey: true }, 'Reservado'],
    ['Guardar', 'k', {}, 'Usa Ctrl o Alt'],
    ['Guardar', 'F13', {}, 'Tecla no válida'],
    ['Ir a la pestaña 1, 2, 3…', 'k', { ctrlKey: true }, 'Usa un número del 1 al 9'],
  ])('says in the row of «%s» why %s is not accepted and keeps waiting', async (name, key, init, reason) => {
    const { keys, help, status, click, press, pending } = await render();

    await click(keys(name));
    await press(name, key, init);

    expect(help(name)).toBe(reason);
    expect(status()).toBe(`${name}: ${reason}`);
    expect(keys(name).textContent!.trim()).toBe('Pulsa las teclas');
    expect(pending()).toEqual({});
  });

  it('swaps two shortcuts through a temporary one, checking the pending keys', async () => {
    const { keys, help, click, press, pending } = await render();

    await click(keys('Guardar'));
    await press('Guardar', 'k', { ctrlKey: true });
    await click(keys('Nueva terminal'));
    await press('Nueva terminal', 's', { ctrlKey: true });
    await click(keys('Guardar'));
    await press('Guardar', 't', { ctrlKey: true });

    expect(help('Guardar')).toBeUndefined();
    expect(pending()).toEqual({ save: ['Ctrl', 'T'], 'new-terminal': ['Ctrl', 'S'] });
  });

  it('leaves nothing pending when the saved keys are typed again', async () => {
    const { draft, keys, click, press } = await render();

    await click(keys('Guardar'));
    await press('Guardar', 'k', { ctrlKey: true });
    await click(keys('Guardar'));
    await press('Guardar', 's', { ctrlKey: true });

    expect(draft.pending()).toBe(false);
  });

  it('restores one shortcut and keeps the focus on its keys', async () => {
    const { keys, restore, click, pending } = await render({ save: ['Ctrl', 'K'] });

    await click(restore('Guardar')!);

    expect(keys('Guardar').textContent!.trim()).toBe('Ctrl + S');
    expect(restore('Guardar')).toBeNull();
    expect(document.activeElement).toBe(keys('Guardar'));
    expect(pending()).toEqual({ save: null });
  });

  it('says who has the keys of a shortcut that cannot be restored', async () => {
    const { help, restore, click, pending } = await render({ save: ['Ctrl', 'K'], 'new-terminal': ['Ctrl', 'S'] });

    await click(restore('Guardar')!);

    expect(help('Guardar')).toBe('Ya lo usa «Nueva terminal»');
    expect(pending()).toEqual({});
  });

  it('restores them all at once', async () => {
    const { keys, restoreAll, click, pending } = await render({ save: ['Ctrl', 'K'], 'new-terminal': ['Ctrl', 'S'] });

    await click(restoreAll()!);

    expect(restoreAll()).toBeNull();
    expect(keys('Nueva terminal').textContent!.trim()).toBe('Ctrl + T');
    expect(document.activeElement).toBe(keys('Abrir los ajustes'));
    expect(pending()).toEqual({ save: null, 'new-terminal': null });
  });
});
