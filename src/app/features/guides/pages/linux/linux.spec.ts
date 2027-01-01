import { TestBed } from '@angular/core/testing';

import { Linux } from './linux';

describe('Linux', () => {
  it('installs with a single curl command', async () => {
    const fixture = TestBed.createComponent(Linux);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;

    expect(element.querySelector('code')!.textContent).toContain('install-linux.sh | sh');
  });
});
