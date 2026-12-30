import { NgTemplateOutlet } from '@angular/common';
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
  icon?: IconName;
  shortcut?: string;
  separated?: boolean;
  danger?: boolean;
  disabled?: boolean;
}

export interface MenuAction {
  id: string;
  label: string;
  icon?: IconName;
  text?: string;
  disabled?: boolean;
}

@Component({
  selector: 'nt-context-menu',
  imports: [Button, Icon, NgTemplateOutlet],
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
  readonly actions = input<readonly MenuAction[]>([]);
  readonly lead = input<readonly MenuItem[]>([]);
  readonly leadToCome = input(0);
  readonly chosen = output<string>();
  readonly closed = output<void>();

  private opener: HTMLElement | null = null;
  private firstFocused: HTMLElement | null = null;
  private placed: { x: number; y: number; left: number; bottom: number } | null = null;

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
      this.firstFocused = this.buttons()[0] ?? null;
      this.firstFocused?.focus();
    });
    afterRenderEffect(() => {
      this.x();
      this.y();
      this.items();
      this.actions();
      this.lead();
      this.keepInside();
      this.followFirstEntry();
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
    const down = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    const right = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    const focused = document.activeElement as HTMLElement;
    const row = this.buttons('.context-menu__action');
    const inRow = row.includes(focused);
    if (down) {
      event.preventDefault();
      const column = this.buttons('.context-menu__item');
      if (row.length) {
        const above = this.buttons('.context-menu__lead .context-menu__item').length;
        column.splice(above, 0, inRow ? focused : row[0]);
      }
      this.focusNext(column, focused, down);
    } else if (right && inRow) {
      event.preventDefault();
      this.focusNext(row, focused, right);
    }
  }

  private focusNext(buttons: readonly HTMLElement[], from: HTMLElement, step: number): void {
    const index = buttons.indexOf(from);
    buttons[(index + step + buttons.length) % buttons.length]?.focus();
  }

  private keepInside(): void {
    const x = this.x();
    const y = this.y();
    const { offsetWidth: width, offsetHeight: height } = this.element;
    const before = this.lead().length && this.placed?.x === x && this.placed.y === y ? this.placed : null;
    const left = before
      ? Math.max(0, Math.min(before.left, window.innerWidth - width))
      : menuStart(x, width, window.innerWidth);
    const top = before
      ? Math.max(0, before.bottom - height)
      : Math.max(this.roomAbove(), menuStart(y, height, window.innerHeight));
    this.placed = { x, y, left, bottom: top + height };
    this.element.style.setProperty('--context-menu-x', `${left}px`);
    this.element.style.setProperty('--context-menu-y', `${top}px`);
  }

  private roomAbove(): number {
    const entry = this.element.querySelector<HTMLElement>('.context-menu__lead button');
    return entry ? this.leadToCome() * entry.offsetHeight + entry.offsetTop : 0;
  }

  private followFirstEntry(): void {
    const first = this.buttons()[0];
    if (this.firstFocused && first && document.activeElement === this.firstFocused) {
      this.firstFocused = first;
      first.focus();
    }
  }

  private buttons(selector = 'button'): HTMLElement[] {
    return [...this.element.querySelectorAll<HTMLElement>(`${selector}:not(:disabled)`)];
  }
}
