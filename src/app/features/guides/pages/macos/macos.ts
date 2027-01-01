import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { CommandBlock } from '../../components/command-block/command-block';
import { Language } from '../../../../shared/language/language';
import { MACOS_TEXTS } from './macos.texts';

@Component({
  imports: [CommandBlock],
  templateUrl: './macos.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'l-page l-page--narrow' },
})
export class Macos {
  protected readonly text = inject(Language).texts(MACOS_TEXTS);
  protected readonly installCommand =
    'curl -fsSL https://github.com/maikissh/nitu/releases/latest/download/install-macos.sh | sh';
}
