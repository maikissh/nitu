import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { CommandBlock } from '../../components/command-block/command-block';
import { Language } from '../../../../shared/language/language';
import { LINUX_TEXTS } from './linux.texts';

@Component({
  imports: [CommandBlock],
  templateUrl: './linux.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'l-page l-page--narrow' },
})
export class Linux {
  protected readonly text = inject(Language).texts(LINUX_TEXTS);
  protected readonly installCommand =
    'curl -fsSL https://github.com/maikissh/nitu/releases/latest/download/install-linux.sh | sh';
  protected readonly graphicsFixes = [
    'env __NV_DISABLE_EXPLICIT_SYNC=1 ~/.local/share/nitu-app/nitu',
    'env WEBKIT_DISABLE_DMABUF_RENDERER=1 ~/.local/share/nitu-app/nitu',
    'env WEBKIT_DISABLE_COMPOSITING_MODE=1 ~/.local/share/nitu-app/nitu',
  ];
}
