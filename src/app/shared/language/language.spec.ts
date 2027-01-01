import { TestBed } from '@angular/core/testing';

import { Language } from './language';

describe('Language', () => {
  beforeEach(() => localStorage.clear());

  it('starts in English', () => {
    expect(TestBed.inject(Language).current()).toBe('en');
  });

  it('remembers the chosen language', () => {
    TestBed.inject(Language).toggle();
    TestBed.resetTestingModule();

    expect(TestBed.inject(Language).current()).toBe('es');
  });

  it('tells the browser which language the page is in', async () => {
    const language = TestBed.inject(Language);

    language.toggle();
    TestBed.tick();

    expect(document.documentElement.lang).toBe('es');
  });
});
