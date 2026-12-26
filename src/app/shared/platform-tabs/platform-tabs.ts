import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

@Component({
  selector: 'nt-platform-tabs',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './platform-tabs.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlatformTabs {}
