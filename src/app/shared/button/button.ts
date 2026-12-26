import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

@Component({
  selector: 'button[ntButton]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'classes()' },
})
export class Button {
  readonly variant = input<'primary' | 'icon'>();

  protected readonly classes = computed(() => {
    const variant = this.variant();
    return variant ? `button button--${variant}` : 'button';
  });
}
