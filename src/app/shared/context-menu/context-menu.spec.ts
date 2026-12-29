import { TestBed } from '@angular/core/testing';

import { ContextMenu } from './context-menu';

describe('ContextMenu', () => {
  beforeEach(() => {
    HTMLElement.prototype.showPopover = () => undefined;
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get: () => 300 });
    vi.stubGlobal('innerHeight', 800);
  });

  afterEach(() => {
    Reflect.deleteProperty(HTMLElement.prototype, 'showPopover');
    Reflect.deleteProperty(HTMLElement.prototype, 'offsetHeight');
    vi.unstubAllGlobals();
  });

  it('opens upwards when it does not fit, also when it is moved without closing', async () => {
    const fixture = TestBed.createComponent(ContextMenu);
    const top = () => (fixture.nativeElement as HTMLElement).style.getPropertyValue('--context-menu-y');
    fixture.componentRef.setInput('x', 10);
    fixture.componentRef.setInput('y', 100);
    fixture.componentRef.setInput('items', [{ id: 'open', label: 'Abrir', icon: 'file' }]);
    await fixture.whenStable();
    expect(top()).toBe('100px');

    fixture.componentRef.setInput('y', 700);
    await fixture.whenStable();

    expect(top()).toBe('400px');
  });
});
