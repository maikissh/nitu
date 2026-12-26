import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { App } from './app';
import { routes } from './app.routes';

describe('App', () => {
  async function render(url: string): Promise<HTMLElement> {
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
    const fixture = TestBed.createComponent(App);
    await TestBed.inject(Router).navigateByUrl(url);
    await fixture.whenStable();
    return fixture.nativeElement;
  }

  it.each([
    ['/', 'Archivos, terminales'],
    ['/linux', 'Instalar en Linux'],
    ['/windows', 'Error 500'],
    ['/macos', 'Error 500'],
    ['/missing', 'Archivos, terminales'],
  ])('opens the page of %s', async (url, heading) => {
    const element = await render(url);

    expect(element.querySelector('h1')?.textContent).toContain(heading);
  });
});
