import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';

import { isWebLink } from '../../../../data/terminals/session/web-links';
import { Button } from '../../../../shared/button/button';
import { Icon } from '../../../../shared/icon/icon';
import { texts } from '../../../../texts/texts';

const GAP = 4;

@Component({
  selector: 'nt-link-card',
  imports: [Button, Icon],
  templateUrl: './link-card.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'link-card',
    popover: 'manual',
    role: 'group',
    '[attr.aria-label]': 'address()',
    '(mousedown)': '$event.preventDefault()',
    '(document:pointerdown)': 'onOutsidePress($event)',
    '(document:keydown)': 'closed.emit()',
    '(window:blur)': 'closed.emit()',
    '(window:resize)': 'closed.emit()',
  },
})
export class LinkCard {
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  protected readonly texts = texts;
  readonly address = input.required<string>();
  readonly link = input.required<DOMRect>();
  readonly opened = output<void>();
  readonly closed = output<void>();

  protected readonly copied = signal(false);
  protected readonly external = computed(() => isWebLink(this.address()));

  constructor() {
    afterRenderEffect(() => {
      const { left, top, bottom } = this.link();
      this.address();
      this.element.showPopover();
      const { offsetWidth: width, offsetHeight: height } = this.element;
      const above = top - height - GAP;
      const start = Math.max(0, Math.min(left, window.innerWidth - width));
      this.element.style.setProperty('--link-card-x', `${start}px`);
      this.element.style.setProperty('--link-card-y', `${above < 0 ? bottom + GAP : above}px`);
    });
  }

  protected onOutsidePress(event: Event): void {
    if (!this.element.contains(event.target as Node)) {
      this.closed.emit();
    }
  }

  protected async copy(): Promise<void> {
    await navigator.clipboard.writeText(this.address());
    this.copied.set(true);
  }
}
