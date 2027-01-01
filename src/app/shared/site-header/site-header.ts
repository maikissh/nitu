import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { Brand } from '../brand/brand';
import { GithubMark } from '../github-mark/github-mark';
import { Language } from '../language/language';
import { PlatformTabs } from '../platform-tabs/platform-tabs';
import { SITE_HEADER_TEXTS } from './site-header.texts';

@Component({
  selector: 'nt-site-header',
  imports: [Brand, GithubMark, PlatformTabs],
  templateUrl: './site-header.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'site-header' },
})
export class SiteHeader {
  protected readonly language = inject(Language);
  protected readonly text = this.language.texts(SITE_HEADER_TEXTS);
}
