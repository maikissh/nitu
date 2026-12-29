import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  afterRenderEffect,
  inject,
  input,
  output,
} from '@angular/core';

import { Button } from '../button/button';
import { Icon, IconName } from '../icon/icon';
import { menuStart } from './menu-position';

export interface MenuItem {
  id: string;
  label: string;
  icon: IconName;
  shortcut?: string;
  separated?: boolean;
  danger?: boolean;
  disabled?: boolean;
}

@Component({
  selector: 'nt-context-menu',
  imports: [Button, Icon],
  templateUrl: './context-menu.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'context-menu',
    popover: 'manual',
    role: 'menu',
    '[style.--context-menu-x]': "x() + 'px'",
    '[style.--context-menu-y]': "y() + 'px'",
    '(document:pointerdown)': 'onOutsidePress($event)',
    '(window:blur)': 'closed.emit()',
    '(keydown)': 'onKeydown($event)',
    '(contextmenu)': '$event.preventDefault()',
  },
})
export class ContextMenu {
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  readonly x = input.required<number>();
  readonly y = input.required<number>();
  readonly items = input.required<readonly MenuItem[]>();
  readonly chosen = output<string>();
  readonly closed = output<void>();

  private opener: HTMLElement | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      if (this.element.contains(document.activeElement)) {
        this.opener?.focus();
      }
    });
    afterNextRender(() => {
      this.opener = document.activeElement as HTMLElement | null;
      this.element.showPopover();
      this.keepInside();
      this.buttons()[0]?.focus();
    });
    afterRenderEffect(() => {
      this.x();
      this.y();
      this.items();
      this.keepInside();
    });
  }

  protected onOutsidePress(event: Event): void {
    if (!this.element.contains(event.target as Node)) {
      this.closed.emit();
    }
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape' || event.key === 'Tab') {
      event.preventDefault();
      this.opener?.focus();
      this.closed.emit();
      return;
    }
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (!step) {
      return;
    }
    event.preventDefault();
    const buttons = this.buttons();
    const index = buttons.indexOf(document.activeElement as HTMLElement);
    buttons[(index + step + buttons.length) % buttons.length]?.focus();
  }

  private keepInside(): void {
    const { offsetWidth: width, offsetHeight: height } = this.element;
    const left = menuStart(this.x(), width, window.innerWidth);
    const top = menuStart(this.y(), height, window.innerHeight);
    this.element.style.setProperty('--context-menu-x', `${left}px`);
    this.element.style.setProperty('--context-menu-y', `${top}px`);
  }

  private buttons(): HTMLElement[] {
    return [...this.element.querySelectorAll<HTMLElement>('button:not(:disabled)')];
  }
}
