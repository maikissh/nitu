import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  templateUrl: './unavailable.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'l-page l-page--narrow' },
})
export class Unavailable {}
