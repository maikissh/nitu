import { TestBed } from '@angular/core/testing';

import { ContextMenu, MenuAction } from './context-menu';

describe('ContextMenu', () => {
  beforeEach(() => {
    HTMLElement.prototype.showPopover = function (this: HTMLElement) {
      this.removeAttribute('popover');
    };
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get: () => 300 });
    vi.stubGlobal('innerHeight', 800);
  });

  afterEach(() => {
    Reflect.deleteProperty(HTMLElement.prototype, 'showPopover');
    Reflect.deleteProperty(HTMLElement.prototype, 'offsetHeight');
    vi.unstubAllGlobals();
  });

  it('opens upwards when it does not fit, also when it is moved without closing', async () => {
    const fixture = TestBed.createComponent(ContextMenu);
    const top = () => (fixture.nativeElement as HTMLElement).style.getPropertyValue('--context-menu-y');
    fixture.componentRef.setInput('x', 10);
    fixture.componentRef.setInput('y', 100);
    fixture.componentRef.setInput('items', [{ id: 'open', label: 'Abrir', icon: 'file' }]);
    await fixture.whenStable();
    expect(top()).toBe('100px');

    fixture.componentRef.setInput('y', 700);
    await fixture.whenStable();

    expect(top()).toBe('400px');
  });

  async function render(actions: MenuAction[]) {
    const fixture = TestBed.createComponent(ContextMenu);
    fixture.componentRef.setInput('x', 10);
    fixture.componentRef.setInput('y', 10);
    fixture.componentRef.setInput('items', [
      { id: 'cut', label: 'Cortar', icon: 'cut' },
      { id: 'paste', label: 'Pegar', icon: 'paste' },
    ]);
    fixture.componentRef.setInput('actions', actions);
    const element = fixture.nativeElement as HTMLElement;
    document.body.appendChild(element);
    await fixture.whenStable();
    const press = (key: string) => {
      document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
      const focused = document.activeElement as HTMLElement;
      return focused.getAttribute('aria-label') ?? focused.textContent!.trim();
    };
    return { fixture, element, press };
  }

  const actions: MenuAction[] = [
    { id: 'heading-1', label: 'Título 1', text: 'H1' },
    { id: 'code', label: 'Código', icon: 'code', disabled: true },
    { id: 'quote', label: 'Cita', icon: 'quote' },
  ];

  it('names every button of the row and reports the chosen one', async () => {
    const { fixture, element } = await render(actions);
    const chosen = vi.fn();
    fixture.componentInstance.chosen.subscribe(chosen);
    const row = [...element.querySelectorAll<HTMLButtonElement>('.context-menu__action')];

    expect(row.map((button) => button.title)).toEqual(['Título 1', 'Código', 'Cita']);
    expect(row.map((button) => button.getAttribute('aria-label'))).toEqual(['Título 1', 'Código', 'Cita']);
    expect(row[0].textContent!.trim()).toBe('H1');
    row[2].click();
    expect(chosen).toHaveBeenCalledWith('quote');
    element.remove();
  });

  it('moves sideways inside the row and up and down between the row and the list', async () => {
    const { element, press } = await render(actions);

    expect(document.activeElement!.getAttribute('aria-label')).toBe('Título 1');
    expect(press('ArrowRight')).toBe('Cita');
    expect(press('ArrowRight')).toBe('Título 1');
    expect(press('ArrowLeft')).toBe('Cita');
    expect(press('ArrowDown')).toBe('Cortar');
    expect(press('ArrowRight')).toBe('Cortar');
    expect(press('ArrowUp')).toBe('Título 1');
    expect(press('ArrowUp')).toBe('Pegar');
    expect(press('ArrowDown')).toBe('Título 1');
    element.remove();
  });

  it('closes with escape from the row', async () => {
    const { fixture, element, press } = await render(actions);
    const closed = vi.fn();
    fixture.componentInstance.closed.subscribe(closed);

    press('Escape');

    expect(closed).toHaveBeenCalled();
    element.remove();
  });

  it('keeps a menu without a row as a plain list', async () => {
    const { element, press } = await render([]);

    expect(element.querySelector('.context-menu__actions')).toBeNull();
    expect(press('ArrowUp')).toBe('Pegar');
    expect(press('ArrowDown')).toBe('Cortar');
    element.remove();
  });

  describe('lead entries', () => {
    beforeEach(() => {
      Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
        configurable: true,
        get: function (this: HTMLElement) {
          return this.localName === 'button' ? 30 : 100 + 30 * this.querySelectorAll('button').length;
        },
      });
    });

    const add = { id: 'add-word', label: 'Añadir', icon: 'plus' as const };
    const suggestions = [
      { id: 'suggestion-0', label: 'burro' },
      { id: 'suggestion-1', label: 'turro' },
    ];

    async function misspelled(y: number) {
      const menu = await render(actions);
      menu.fixture.componentRef.setInput('leadToCome', 5);
      menu.fixture.componentRef.setInput('lead', [add]);
      menu.fixture.componentRef.setInput('y', y);
      await menu.fixture.whenStable();
      const place = () => Number.parseFloat(menu.element.style.getPropertyValue('--context-menu-y'));
      const height = () => menu.element.offsetHeight;
      const arrive = async () => {
        menu.fixture.componentRef.setInput('lead', [...suggestions, add]);
        await menu.fixture.whenStable();
      };
      return { ...menu, place, height, arrive };
    }

    it.each([
      ['in the middle', 300],
      ['near the bottom', 790],
      ['near the top', 20],
    ])('grows upwards when the suggestions arrive, %s', async (_, y) => {
      const { element, place, height, arrive } = await misspelled(y);
      const bottom = place() + height();

      await arrive();

      expect(place() + height()).toBe(bottom);
      expect(place()).toBeGreaterThanOrEqual(0);
      element.remove();
    });

    it('lists them above the row and walks through everything with the arrows', async () => {
      const { element, press, arrive } = await misspelled(300);

      await arrive();

      expect(element.firstElementChild!.className).toBe('context-menu__lead');
      expect(document.activeElement!.textContent!.trim()).toBe('burro');
      expect(press('ArrowDown')).toBe('turro');
      expect(press('ArrowDown')).toBe('Añadir');
      expect(press('ArrowDown')).toBe('Título 1');
      expect(press('ArrowDown')).toBe('Cortar');
      element.remove();
    });

    it('does not take the focus from where the person has moved it', async () => {
      const { element, press, arrive } = await misspelled(300);

      press('ArrowDown');
      await arrive();

      expect(document.activeElement!.getAttribute('aria-label')).toBe('Título 1');
      element.remove();
    });
  });
});
