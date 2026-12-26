import { ChangeDetectionStrategy, Component } from '@angular/core';

import { Brand } from '../brand/brand';
import { GithubMark } from '../github-mark/github-mark';
import { PlatformTabs } from '../platform-tabs/platform-tabs';

@Component({
  selector: 'nt-site-header',
  imports: [Brand, GithubMark, PlatformTabs],
  templateUrl: './site-header.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'site-header' },
})
export class SiteHeader {}
