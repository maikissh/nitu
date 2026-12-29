import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  booleanAttribute,
  inject,
  input,
  output,
} from '@angular/core';

import { texts } from '../../texts/texts';
import { Button } from '../button/button';
import { Icon } from '../icon/icon';

const LEAVE_LIMIT_MS = 500;

let dialogCount = 0;

@Component({
  selector: 'dialog[ntDialog]',
  imports: [Button, Icon],
  templateUrl: './dialog.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'dialog',
    '[attr.aria-labelledby]': 'headingId',
    '(close)': 'closed.emit()',
    '(cancel)': 'cancel($event)',
  },
})
export class Dialog {
  protected readonly texts = texts;
  readonly heading = input.required<string>();
  readonly closeable = input(false, { transform: booleanAttribute });
  readonly closed = output<void>();

  protected readonly headingId = `dialog-heading-${++dialogCount}`;

  private readonly element = inject<ElementRef<HTMLDialogElement>>(ElementRef).nativeElement;
  private opener: HTMLElement | null = null;

  constructor() {
    afterNextRender(() => {
      this.opener = document.activeElement as HTMLElement | null;
      this.element.showModal();
    });
    inject(DestroyRef).onDestroy(() => {
      if (this.element.open) {
        this.playLeave();
        this.element.close();
      }
      this.opener?.focus();
    });
  }

  protected cancel(event: Event): void {
    event.preventDefault();
    this.closed.emit();
  }

  private playLeave(): void {
    const ghost = this.element.cloneNode(true) as HTMLDialogElement;
    ghost.inert = true;
    ghost.classList.add('dialog--leaving');
    const copies = ghost.querySelectorAll('input');
    this.element.querySelectorAll('input').forEach((input, index) => (copies[index].checked = input.checked));
    ghost.addEventListener('animationend', () => ghost.remove());
    setTimeout(() => ghost.remove(), LEAVE_LIMIT_MS);
    document.body.append(ghost);
  }
}
