import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { texts } from '../../../../texts/texts';

@Component({
  selector: 'button[ntUpcomingSetting]',
  templateUrl: './upcoming-setting.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'c-setting-row c-setting-row--disabled', type: 'button', disabled: '' },
})
export class UpcomingSetting {
  protected readonly texts = texts;
  readonly name = input.required<string>();
}
