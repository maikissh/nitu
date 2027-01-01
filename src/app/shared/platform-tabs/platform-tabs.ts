import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { Language } from '../language/language';
import { PLATFORM_TABS_TEXTS } from './platform-tabs.texts';

@Component({
  selector: 'nt-platform-tabs',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './platform-tabs.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlatformTabs {
  protected readonly text = inject(Language).texts(PLATFORM_TABS_TEXTS);
}
