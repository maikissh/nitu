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

  it('shows the MIT license of Nitu with its author', async () => {
    const fixture = TestBed.createComponent(LicenseDialog);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.textContent).toContain('MIT License');
    expect(element.textContent).toContain('Copyright (c) 2026 Daniel (@maikissh), Nitu');
    expect(element.textContent).toContain('THE SOFTWARE IS PROVIDED "AS IS"');
  });
});
