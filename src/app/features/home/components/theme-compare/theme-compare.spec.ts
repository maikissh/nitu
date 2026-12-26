import { TestBed } from '@angular/core/testing';

import { ThemeCompare } from './theme-compare';

describe('ThemeCompare', () => {
  async function render() {
    const fixture = TestBed.createComponent(ThemeCompare);
    await fixture.whenStable();
    return fixture;
  }

  it('moves the cut with the slider', async () => {
    const fixture = await render();
    const element: HTMLElement = fixture.nativeElement;
    const control = element.querySelector('input')!;

    control.value = '80';
    control.dispatchEvent(new Event('input'));
    await fixture.whenStable();

    const compare = element.querySelector<HTMLElement>('.theme-compare')!;
    expect(compare.style.getPropertyValue('--theme-compare-cut')).toBe('80%');
  });
});
