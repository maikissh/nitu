import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { CommandBlock } from '../../components/command-block/command-block';
import { Language } from '../../../../shared/language/language';
import { WINDOWS_TEXTS } from './windows.texts';

@Component({
  imports: [CommandBlock],
  templateUrl: './windows.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'l-page l-page--narrow' },
})
export class Windows {
  protected readonly text = inject(Language).texts(WINDOWS_TEXTS);
}
