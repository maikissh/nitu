import { TestBed } from '@angular/core/testing';

import { Select } from './select';

const options = [
  { value: 'dejavu', label: 'DejaVu Sans Mono' },
  { value: 'fira', label: 'Fira Code', disabled: true },
  { value: 'hack', label: 'Hack' },
  { value: 'jet', label: 'JetBrains Mono' },
];

describe('Select', () => {
  const { showPopover } = HTMLElement.prototype;

  beforeAll(() => (HTMLElement.prototype.showPopover = () => undefined));
  afterAll(() => (HTMLElement.prototype.showPopover = showPopover));

  async function render(value = 'hack', disabled = false) {
    const fixture = TestBed.createComponent(Select);
    fixture.componentRef.setInput('options', options);
    fixture.componentRef.setInput('value', value);
    fixture.componentRef.setInput('label', 'Letra');
    fixture.componentRef.setInput('disabled', disabled);
    const chosen: string[] = [];
    fixture.componentInstance.valueChange.subscribe((next) => chosen.push(next));
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const control = element.querySelector('button')!;
    const list = () => element.querySelector('[role="listbox"]');
    const items = () => [...element.querySelectorAll<HTMLElement>('[role="option"]')];
    const focused = () => element.querySelector('.select__option--focused')?.textContent!.trim();
    async function click(target: HTMLElement): Promise<void> {
      target.click();
      await fixture.whenStable();
    }
    async function press(key: string, from: HTMLElement = control): Promise<KeyboardEvent> {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
      from.dispatchEvent(event);
      await fixture.whenStable();
      return event;
    }
    return { fixture, element, control, list, items, focused, click, press, chosen };
  }

  it('shows the chosen label and opens a list that marks it', async () => {
    const { control, list, items, click } = await render();
    expect(control.textContent!.trim()).toBe('Hack');
    expect(control.getAttribute('aria-label')).toBe('Letra');
    expect(list()).toBeNull();

    await click(control);

    expect(control.getAttribute('aria-expanded')).toBe('true');
    expect(control.getAttribute('aria-controls')).toBe(list()!.id);
    expect(control.getAttribute('aria-activedescendant')).toBe(items()[2].id);
    expect(items().map((item) => item.getAttribute('aria-selected'))).toEqual(['false', 'false', 'true', 'false']);
    expect(items()[1].getAttribute('aria-disabled')).toBe('true');
  });

  it('emits the clicked option and ignores a disabled or unchanged one', async () => {
    const { control, list, items, click, chosen } = await render();
    await click(control);
    await click(items()[1]);
    expect(list()).not.toBeNull();
    await click(items()[2]);
    expect(list()).toBeNull();
    await click(control);
    await click(items()[0]);

    expect(chosen).toEqual(['dejavu']);
  });

  it.each(['Enter', ' ', 'ArrowDown', 'ArrowUp'])('opens with «%s» on the chosen option', async (key) => {
    const { press, focused } = await render();

    expect((await press(key)).defaultPrevented).toBe(true);

    expect(focused()).toBe('Hack');
  });

  it('moves with the keys over the disabled ones and stays put on Enter', async () => {
    const { press, focused, list, chosen } = await render();
    await press('ArrowDown');

    await press('ArrowUp');
    expect(focused()).toBe('DejaVu Sans Mono');
    await press('End');
    expect(focused()).toBe('JetBrains Mono');
    await press('Home');
    expect(focused()).toBe('DejaVu Sans Mono');
    await press('ArrowDown');
    await press('Enter');

    expect(list()).toBeNull();
    expect(chosen).toEqual([]);
  });

  it('jumps to the option that starts with what is typed', async () => {
    const { press, focused, chosen } = await render();

    await press('j');
    expect(focused()).toBe('JetBrains Mono');
    await press('Enter');

    expect(chosen).toEqual(['jet']);
  });

  it('closes with Escape without changes and keeps the key from the dialog', async () => {
    const { element, press, list, chosen } = await render();
    await press('Enter');
    await press('End');
    let escaped = 0;
    const outside = () => escaped++;
    element.parentElement!.addEventListener('keydown', outside);

    const event = await press('Escape');
    element.parentElement!.removeEventListener('keydown', outside);

    expect([event.defaultPrevented, escaped, list(), chosen]).toEqual([true, 0, null, []]);
  });

  it('leaves Escape alone while closed', async () => {
    const { press } = await render();

    expect((await press('Escape')).defaultPrevented).toBe(false);
  });

  it('closes with Tab and with a press outside', async () => {
    const { fixture, control, press, click, list } = await render();
    await click(control);
    expect((await press('Tab')).defaultPrevented).toBe(false);
    expect(list()).toBeNull();

    await click(control);
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    await fixture.whenStable();

    expect(list()).toBeNull();
  });

  it('does not open while disabled', async () => {
    const { control, press, list } = await render('hack', true);

    await press('Enter');

    expect(control.disabled).toBe(true);
    expect(list()).toBeNull();
  });
});
