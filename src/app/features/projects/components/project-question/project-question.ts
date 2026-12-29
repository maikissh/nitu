import { ChangeDetectionStrategy, Component, output } from '@angular/core';

import { Button } from '../../../../shared/button/button';
import { Dialog } from '../../../../shared/dialog/dialog';
import { OpenFolderButton } from '../open-folder-button/open-folder-button';
import { texts } from '../../../../texts/texts';

@Component({
  selector: 'nt-project-question',
  imports: [Button, Dialog, OpenFolderButton],
  templateUrl: './project-question.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectQuestion {
  protected readonly texts = texts;
  readonly back = output<void>();
  readonly finished = output<void>();
}
