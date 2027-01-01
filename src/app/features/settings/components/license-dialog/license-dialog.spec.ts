import { TestBed } from '@angular/core/testing';

import { LicenseDialog } from './license-dialog';

describe('LicenseDialog', () => {
  beforeAll(() => {
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
      this.open = true;
    };
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
      this.open = false;
    };
  });

  it('shows the GPL license of Nitu with its author and its additional terms', async () => {
    const fixture = TestBed.createComponent(LicenseDialog);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.textContent).toContain('GNU GENERAL PUBLIC LICENSE');
    expect(element.textContent).toContain('Created by Daniel (@maikissh), Nitu');
    expect(element.textContent).toContain('No rights are granted to use the name "Nitu" or its logo');
    expect(element.textContent).toContain('Copyright (c) 2026-2027 Daniel (@maikissh), Nitu');
    expect(element.textContent).toContain('END OF TERMS AND CONDITIONS');
    const headings = [...element.querySelectorAll('h3')].map((heading) => heading.textContent);
    expect(headings).toContain('0. Definitions.');
    expect(headings).toContain('TERMS AND CONDITIONS');
    const items = [...element.querySelectorAll('.license-text__item')].map((item) => item.textContent!.trim());
    expect(items.some((item) => item.startsWith('a) The work must carry'))).toBe(true);
    expect(items.some((item) => item.startsWith('1. Attribution (section 7b).'))).toBe(true);
    const code = [...element.querySelectorAll('pre')].map((block) => block.textContent);
    expect(code.some((block) => block!.includes('does.>\nCopyright (C) <year>'))).toBe(true);
  });
});
