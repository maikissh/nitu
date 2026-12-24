import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  input,
  output,
} from '@angular/core';

let dialogCount = 0;

@Component({
  selector: 'dialog[ntDialog]',
  templateUrl: './dialog.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'dialog',
    '[attr.aria-labelledby]': 'headingId',
    '(close)': 'closed.emit()',
  },
})
export class Dialog {
  readonly heading = input.required<string>();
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
        this.element.close();
      }
      this.opener?.focus();
    });
  }
}
