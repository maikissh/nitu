import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type IconName = 'chevron-down' | 'chevron-right' | 'file' | 'folder-open' | 'triangle-alert' | 'x';

@Component({
  selector: 'nt-icon',
  templateUrl: './icon.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'icon', 'aria-hidden': 'true' },
})
export class Icon {
  readonly name = input.required<IconName>();
}
