import { ChangeDetectionStrategy, Component, booleanAttribute, computed, input } from '@angular/core';

@Component({
  selector: 'button[ntButton]',
  template: '<ng-content />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'classes()' },
})
export class Button {
  readonly variant = input<'primary' | 'icon' | 'row' | 'tab' | 'mode'>();
  readonly selected = input(false, { transform: booleanAttribute });

  protected readonly classes = computed(() => {
    const variant = this.variant();
    const classes = variant ? `button button--${variant}` : 'button';
    return this.selected() ? `${classes} button--selected` : classes;
  });
}
