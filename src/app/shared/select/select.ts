import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  booleanAttribute,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';

import { Icon } from '../icon/icon';
import { SelectOption, findSelectOption, stepSelectOption } from './select-navigation';
import { placeSelectList } from './select-placement';

const TYPING_PAUSE_MS = 500;
const PAGE_STEP = 10;
const GAP_PX = 4;

let selectCount = 0;

@Component({
  selector: 'nt-select',
  imports: [Icon],
  templateUrl: './select.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'select',
    '[class.select--wide]': 'wide()',
    '(keydown)': 'onKeydown($event)',
    '(keyup)': 'onKeyup($event)',
    '(document:pointerdown)': 'onOutsidePress($event)',
    '(window:resize)': 'close()',
    '(window:blur)': 'close()',
  },
})
export class Select {
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  readonly options = input.required<readonly SelectOption[]>();
  readonly value = input.required<string>();
  readonly label = input.required<string>();
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly wide = input(false, { transform: booleanAttribute });
  readonly valueChange = output<string>();

  protected readonly listId = `select-list-${++selectCount}`;
  private readonly open = signal(false);
  protected readonly shown = computed(() => this.open() && !this.disabled());
  protected readonly focused = signal(-1);
  protected readonly valueLabel = computed(
    () => this.options().find((option) => option.value === this.value())?.label ?? '',
  );

  private readonly control = viewChild.required<ElementRef<HTMLButtonElement>>('control');
  private readonly list = viewChild<ElementRef<HTMLElement>>('list');
  private typed = '';
  private typedAt = 0;

  constructor() {
    afterRenderEffect((onCleanup) => {
      const list = this.list()?.nativeElement;
      if (!list) {
        return;
      }
      list.showPopover();
      const { top, left } = this.control().nativeElement.getBoundingClientRect();
      const closeIfMoved = () => {
        const now = this.control().nativeElement.getBoundingClientRect();
        if (Math.abs(now.top - top) > 1 || Math.abs(now.left - left) > 1) {
          this.close();
        }
      };
      document.addEventListener('scroll', closeIfMoved, true);
      onCleanup(() => document.removeEventListener('scroll', closeIfMoved, true));
    });
    afterRenderEffect(() => {
      const list = this.list()?.nativeElement;
      if (list && this.options()) {
        this.place(list);
      }
    });
    afterRenderEffect(() => {
      const list = this.list()?.nativeElement;
      const option = list?.children[this.focused()] as HTMLElement | undefined;
      if (list && option) {
        const below = option.offsetTop + option.offsetHeight - list.clientHeight;
        list.scrollTop = Math.max(below, Math.min(list.scrollTop, option.offsetTop));
      }
    });
  }

  protected optionId(index: number): string {
    return `${this.listId}-${index}`;
  }

  protected toggle(): void {
    this.control().nativeElement.focus({ preventScroll: true });
    if (this.shown()) {
      this.close();
    } else {
      this.show();
    }
  }

  protected close(): void {
    this.open.set(false);
    this.typed = '';
  }

  protected point(index: number): void {
    if (!this.options()[index].disabled) {
      this.focused.set(index);
    }
  }

  protected choose(index: number): void {
    const option = this.options()[index];
    if (!option || option.disabled) {
      return;
    }
    this.close();
    if (option.value !== this.value()) {
      this.valueChange.emit(option.value);
    }
  }

  protected onOutsidePress(event: Event): void {
    const own = this.element.closest('label') ?? this.element;
    if (!own.contains(event.target as Node)) {
      this.close();
    }
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (this.disabled() || event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    const typing = this.typed !== '' && event.timeStamp - this.typedAt < TYPING_PAUSE_MS;
    if (event.key.length === 1 && (event.key !== ' ' || typing)) {
      this.type(event, typing);
    } else if (this.shown()) {
      this.onListKey(event);
    } else if (['Enter', ' ', 'ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      event.preventDefault();
      this.show();
      if (event.key === 'Home' || event.key === 'End') {
        this.onListKey(event);
      }
    }
  }

  protected onKeyup(event: KeyboardEvent): void {
    if (event.key === ' ') {
      event.preventDefault();
    }
  }

  private onListKey(event: KeyboardEvent): void {
    if (event.key === 'Tab') {
      this.close();
      return;
    }
    const moves: Record<string, [from: number, step: number]> = {
      ArrowDown: [this.focused(), 1],
      ArrowUp: [this.focused(), -1],
      PageDown: [this.focused(), PAGE_STEP],
      PageUp: [this.focused(), -PAGE_STEP],
      Home: [-1, 1],
      End: [this.options().length, -1],
    };
    const move = moves[event.key];
    if (move) {
      this.focused.set(stepSelectOption(this.options(), ...move));
    } else if (event.key === 'Enter' || event.key === ' ') {
      this.choose(this.focused());
    } else if (event.key === 'Escape') {
      event.stopPropagation();
      this.close();
    } else {
      return;
    }
    event.preventDefault();
  }

  private type(event: KeyboardEvent, typing: boolean): void {
    event.preventDefault();
    if (!this.shown()) {
      this.show();
    }
    this.typed = (typing ? this.typed : '') + event.key;
    this.typedAt = event.timeStamp;
    const found = findSelectOption(this.options(), this.typed, this.focused());
    if (found !== null) {
      this.focused.set(found);
    }
  }

  private show(): void {
    const selected = this.options().findIndex((option) => option.value === this.value());
    const usable = selected >= 0 && !this.options()[selected].disabled;
    this.focused.set(usable ? selected : stepSelectOption(this.options(), -1, 1));
    this.open.set(true);
  }

  private place(list: HTMLElement): void {
    const anchor = this.control().nativeElement.getBoundingClientRect();
    list.style.removeProperty('--select-list-block-size');
    list.style.setProperty('--select-list-min-inline-size', `${anchor.width}px`);
    const { left, top, blockSize } = placeSelectList(
      anchor,
      { width: list.offsetWidth, height: list.offsetHeight },
      { width: window.innerWidth, height: window.innerHeight },
      GAP_PX,
    );
    list.style.setProperty('--select-list-x', `${left}px`);
    list.style.setProperty('--select-list-y', `${top}px`);
    list.style.setProperty('--select-list-block-size', `${blockSize}px`);
  }
}
