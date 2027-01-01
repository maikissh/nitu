import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';

import {
  closeWindow,
  followMaximized,
  minimizeWindow,
  toggleMaximizeWindow,
} from '../../../../data/settings/appearance/window/window-frame';
import { Icon } from '../../../../shared/icon/icon';
import { texts } from '../../../../texts/texts';

@Component({
  selector: 'nt-title-bar',
  imports: [Icon],
  templateUrl: './title-bar.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'title-bar', 'data-tauri-drag-region': '' },
})
export class TitleBar {
  protected readonly texts = texts;
  protected readonly maximized = signal(false);

  constructor() {
    const following = followMaximized((maximized) => this.maximized.set(maximized)).catch(() => undefined);
    inject(DestroyRef).onDestroy(() => void following.then((stop) => stop?.()));
  }

  protected minimize(): void {
    void minimizeWindow().catch(() => undefined);
  }

  protected toggleMaximize(): void {
    void toggleMaximizeWindow().catch(() => undefined);
  }

  protected close(): void {
    void closeWindow().catch(() => undefined);
  }
}
