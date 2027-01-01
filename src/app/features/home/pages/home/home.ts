import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { GithubMark } from '../../../../shared/github-mark/github-mark';
import { ThemeCompare } from '../../components/theme-compare/theme-compare';
import { Language } from '../../../../shared/language/language';
import { HOME_TEXTS } from './home.texts';

@Component({
  imports: [GithubMark, RouterLink, ThemeCompare],
  templateUrl: './home.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'l-page' },
})
export class Home {
  protected readonly text = inject(Language).texts(HOME_TEXTS);
}
