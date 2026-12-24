import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  booleanAttribute,
  inject,
  input,
  output,
} from '@angular/core';

import { sizeAfterDrag, sizeAfterKey } from './resize-handle-size';

@Component({
  selector: 'div[ntResizeHandle]',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'resize-handle',
    role: 'separator',
    tabindex: '0',
    'aria-orientation': 'vertical',
    '[attr.aria-label]': 'label()',
    '[attr.aria-valuenow]': 'size()',
    '[attr.aria-valuemin]': 'min()',
    '[attr.aria-valuemax]': 'max()',
    '(pointerdown)': 'onPointerDown($event)',
    '(pointermove)': 'onPointerMove($event)',
    '(lostpointercapture)': 'onRelease()',
    '(keydown)': 'onKeydown($event)',
    '(keyup)': 'onRelease()',
    '(blur)': 'onRelease()',
  },
})
export class ResizeHandle {
  readonly label = input.required<string>();
  readonly size = input.required<number>();
  readonly min = input.required<number>();
  readonly max = input.required<number>();
  readonly reversed = input(false, { transform: booleanAttribute });
  readonly sizeChange = output<number>();
  readonly resized = output<number>();

  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private drag: { x: number; size: number } | null = null;
  private pending: number | null = null;

  protected onPointerDown(event: PointerEvent): void {
    if (event.button !== 0) {
      return;
    }
    event.preventDefault();
    this.element.setPointerCapture(event.pointerId);
    this.drag = { x: event.clientX, size: this.size() };
  }

  protected onPointerMove(event: PointerEvent): void {
    if (!this.drag) {
      return;
    }
    const offset = event.clientX - this.drag.x;
    this.change(
      sizeAfterDrag(
        this.drag.size,
        this.reversed() ? -offset : offset,
        this.element.parentElement?.clientWidth ?? 0,
        { min: this.min(), max: this.max() },
      ),
    );
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }
    const size = sizeAfterKey(event.key, this.size(), this.reversed(), {
      min: this.min(),
      max: this.max(),
    });
    if (size === null) {
      return;
    }
    event.preventDefault();
    this.change(size);
  }

  protected onRelease(): void {
    this.drag = null;
    if (this.pending !== null) {
      this.resized.emit(this.pending);
      this.pending = null;
    }
  }

  private change(size: number): void {
    if (size !== this.size()) {
      this.pending = size;
      this.sizeChange.emit(size);
    }
  }
}
