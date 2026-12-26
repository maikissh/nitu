import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { Dialog } from './dialog';

@Component({
  imports: [Dialog],
  template: '<dialog ntDialog heading="Título" [closeable]="closeable()" (closed)="count = count + 1">Texto</dialog>',
})
class Host {
  readonly closeable = signal(false);
  count = 0;
}

describe('Dialog', () => {
  beforeAll(() => {
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
      this.open = true;
    };
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
      this.open = false;
    };
  });

  async function render() {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const closeButton = () => element.querySelector<HTMLButtonElement>('button[aria-label="Cerrar"]');
    return { fixture, closeButton };
  }

  it('has no close button unless asked for', async () => {
    const { closeButton } = await render();

    expect(closeButton()).toBeNull();
  });

  it('emits closed from the close button when asked for', async () => {
    const { fixture, closeButton } = await render();
    fixture.componentInstance.closeable.set(true);
    await fixture.whenStable();

    expect(closeButton()?.title).toBe('Cerrar');
    closeButton()!.click();

    expect(fixture.componentInstance.count).toBe(1);
  });
});
