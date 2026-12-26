import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterRenderEffect,
  inject,
  input,
  signal,
  viewChildren,
} from '@angular/core';

import { CommandBlock } from '../command-block/command-block';

export interface CommandOption {
  id: string;
  command: string;
}

@Component({
  selector: 'nt-command-swap',
  imports: [CommandBlock],
  templateUrl: './command-swap.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommandSwap {
  readonly options = input.required<readonly CommandOption[]>();
  readonly selected = input.required<string>();

  protected readonly height = signal<number | null>(null);

  private readonly items = viewChildren<ElementRef<HTMLElement>>('item');
  private observer: ResizeObserver | undefined;

  constructor() {
    afterRenderEffect(() => {
      const index = this.options().findIndex((option) => option.id === this.selected());
      const element = this.items()[index]?.nativeElement;
      this.observer?.disconnect();
      if (!element || typeof ResizeObserver === 'undefined') {
        return;
      }
      this.observer = new ResizeObserver(() => this.height.set(element.offsetHeight));
      this.observer.observe(element);
    });
    inject(DestroyRef).onDestroy(() => this.observer?.disconnect());
  }
}
