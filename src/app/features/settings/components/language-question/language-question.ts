import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';

import { Button } from '../../../../shared/button/button';
import { texts } from '../../../../texts/texts';

let questionCount = 0;

@Component({
  selector: 'nt-language-question',
  imports: [Button],
  templateUrl: './language-question.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'language-question',
    role: 'alertdialog',
    '[attr.aria-labelledby]': 'textId',
    '(keydown.escape)': 'onEscape($event)',
  },
})
export class LanguageQuestion {
  protected readonly texts = texts;
  readonly text = input.required<string>();
  readonly action = input.required<string>();
  readonly confirmed = output<void>();
  readonly cancelled = output<void>();

  protected readonly textId = `language-question-${++questionCount}`;
  private readonly confirmButton = viewChild.required<ElementRef<HTMLButtonElement>>('confirm');

  constructor() {
    let opener: HTMLElement | null = null;
    afterNextRender(() => {
      opener = document.activeElement as HTMLElement | null;
      this.confirmButton().nativeElement.focus();
    });
    inject(DestroyRef).onDestroy(() => opener?.focus());
  }

  protected onEscape(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.cancelled.emit();
  }
}
