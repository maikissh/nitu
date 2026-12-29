import { ChangeDetectionStrategy, Component, inject, output } from '@angular/core';

import { Button } from '../../../../shared/button/button';
import { Icon } from '../../../../shared/icon/icon';
import { texts } from '../../../../texts/texts';
import { UpdateState } from '../../logic/update-state';

@Component({
  selector: 'nt-update-notice',
  imports: [Button, Icon],
  templateUrl: './update-notice.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UpdateNotice {
  private readonly updates = inject(UpdateState);

  protected readonly texts = texts;
  protected readonly version = this.updates.noticeVersion;
  readonly aboutRequested = output<void>();

  protected openAbout(): void {
    this.updates.dismissNotice();
    this.aboutRequested.emit();
  }

  protected dismiss(): void {
    this.updates.dismissNotice();
  }
}
