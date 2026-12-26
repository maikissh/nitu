import { TestBed } from '@angular/core/testing';

import { CommandSwap } from './command-swap';

describe('CommandSwap', () => {
  async function render() {
    const fixture = TestBed.createComponent(CommandSwap);
    fixture.componentRef.setInput('options', [
      { id: 'arch', command: 'pacman' },
      { id: 'fedora', command: 'dnf' },
    ]);
    fixture.componentRef.setInput('selected', 'arch');
    await fixture.whenStable();
    return fixture;
  }

  it('leaves only the selected command reachable', async () => {
    const fixture = await render();
    const items = (fixture.nativeElement as HTMLElement).querySelectorAll('.command-swap__item');

    fixture.componentRef.setInput('selected', 'fedora');
    await fixture.whenStable();

    expect(items[0].hasAttribute('inert')).toBe(true);
    expect(items[1].hasAttribute('inert')).toBe(false);
  });
});
