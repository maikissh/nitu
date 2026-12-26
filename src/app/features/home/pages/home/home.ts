import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

import { GithubMark } from '../../../../shared/github-mark/github-mark';
import { ThemeCompare } from '../../components/theme-compare/theme-compare';

@Component({
  imports: [GithubMark, RouterLink, ThemeCompare],
  templateUrl: './home.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'l-page' },
})
export class Home {}
