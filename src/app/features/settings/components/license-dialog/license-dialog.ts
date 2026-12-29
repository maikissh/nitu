import { ChangeDetectionStrategy, Component, output } from '@angular/core';

import { LICENSE_PARAGRAPHS } from '../../../../data/settings/about/license';
import { Dialog } from '../../../../shared/dialog/dialog';
import { texts } from '../../../../texts/texts';

@Component({
  selector: 'nt-license-dialog',
  imports: [Dialog],
  templateUrl: './license-dialog.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LicenseDialog {
  protected readonly texts = texts;
  protected readonly paragraphs = LICENSE_PARAGRAPHS;
  readonly closed = output<void>();
}
