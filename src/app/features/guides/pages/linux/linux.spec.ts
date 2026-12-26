import { TestBed } from '@angular/core/testing';

import { Linux } from './linux';

describe('Linux', () => {
  async function render() {
    const fixture = TestBed.createComponent(Linux);
    await fixture.whenStable();
    return fixture;
  }

  it('shows only the steps of the chosen distribution', async () => {
    const fixture = await render();
    const element: HTMLElement = fixture.nativeElement;
    const shown = () => element.querySelector('.command-swap__item--active')!.textContent;
    expect(shown()).toContain('pacman');

    element.querySelectorAll<HTMLButtonElement>('.c-tabs__tab')[1].click();
    await fixture.whenStable();

    expect(shown()).toContain('apt install');
    expect(shown()).not.toContain('pacman');
  });
});
