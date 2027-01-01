import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { App } from './app';
import { routes } from './app.routes';

describe('App', () => {
  beforeEach(() => localStorage.clear());

  async function render(url: string): Promise<HTMLElement> {
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
    const fixture = TestBed.createComponent(App);
    await TestBed.inject(Router).navigateByUrl(url);
    await fixture.whenStable();
    return fixture.nativeElement;
  }

  it.each([
    ['/', 'Files, terminals'],
    ['/linux', 'Install on Linux'],
    ['/windows', 'Install on Windows'],
    ['/macos', 'Install on macOS'],
    ['/missing', 'Files, terminals'],
  ])('opens the page of %s', async (url, heading) => {
    const element = await render(url);

    expect(element.querySelector('h1')?.textContent).toContain(heading);
  });

  it('switches the whole page to Spanish with the header button', async () => {
    const element = await render('/');

    element.querySelector<HTMLButtonElement>('.site-header__language')!.click();
    await new Promise((resolve) => setTimeout(resolve));

    expect(element.querySelector('h1')?.textContent).toContain('Archivos, terminales');
    expect(element.querySelector('.site-header__option--active')?.textContent).toContain('ES');
  });
});
