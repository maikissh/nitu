import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'button[ntUpcomingSetting]',
  templateUrl: './upcoming-setting.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'c-setting-row c-setting-row--disabled', type: 'button', disabled: '' },
})
export class UpcomingSetting {
  readonly name = input.required<string>();
}
