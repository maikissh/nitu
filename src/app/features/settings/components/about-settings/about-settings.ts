import { ChangeDetectionStrategy, Component, computed, inject, output, signal } from '@angular/core';

import { readAppName } from '../../../../data/settings/about/app-name';
import { readAppVersion } from '../../../../data/settings/about/app-version';
import {
  AUTHOR_URL,
  ISSUE_BOARD_URL,
  ISSUES_URL,
  LATEST_RELEASE_URL,
  NEW_ISSUE_URL,
  REPOSITORY_URL,
} from '../../../../data/settings/about/project-links';
import { systemFor } from '../../../../data/values/system/system';
import { openWebLink } from '../../../../data/terminals/session/web-links';
import { Button } from '../../../../shared/button/button';
import { Icon, IconName } from '../../../../shared/icon/icon';
import { failureText } from '../../../../texts/failures';
import { texts } from '../../../../texts/texts';
import { UpdateState } from '../../logic/update-state';

const STACK: { name: string; icon: IconName }[] = [
  { name: 'Tauri', icon: 'tauri' },
  { name: 'Angular', icon: 'angular' },
  { name: 'Rust', icon: 'rust' },
];

interface UpdateRow {
  button: string;
  spokenButton?: string;
  status?: string;
  busy?: boolean;
  run?: () => void;
}

@Component({
  selector: 'nt-about-settings',
  imports: [Button, Icon],
  templateUrl: './about-settings.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'l-flex l-flex--column l-flex--gap-6' },
})
export class AboutSettings {
  private readonly updates = inject(UpdateState);

  protected readonly texts = texts;
  protected readonly name = signal<string | null>('');
  protected readonly version = signal<string | null>('');
  protected readonly authorUrl = AUTHOR_URL;
  protected readonly repositoryUrl = REPOSITORY_URL;
  protected readonly newIssueUrl = NEW_ISSUE_URL;
  protected readonly issueBoardUrl = ISSUE_BOARD_URL;
  protected readonly issuesUrl = ISSUES_URL;
  protected readonly unstable = systemFor(navigator.userAgent) === 'macos';
  protected readonly stack = STACK;
  readonly licenseRequested = output<void>();
  protected readonly title = computed(() => {
    const name = this.name();
    return name === null ? texts().settings.about.unavailable : `${name} ${this.version() ?? ''}`.trim();
  });

  protected readonly update = computed<UpdateRow>(() => {
    const about = texts().settings.about;
    const moment = this.updates.moment();
    const check = () => void this.updates.check();
    switch (moment.kind) {
      case 'unchecked':
        return { button: about.check, run: check };
      case 'checking':
        return { button: about.checking, busy: true };
      case 'upToDate':
        return { button: about.check, status: about.upToDate, run: check };
      case 'noReleases':
        return { button: about.check, status: about.noReleases, run: check };
      case 'available':
        return moment.selfUpdate
          ? { button: about.updateTo(moment.version), run: () => void this.updates.download() }
          : { button: about.seeVersion(moment.version), run: () => this.openLink(LATEST_RELEASE_URL) };
      case 'downloading':
        return {
          button: moment.percent === null ? about.downloading : about.downloadingPercent(moment.percent),
          spokenButton: about.downloading,
          busy: true,
        };
      case 'ready':
        return {
          button: about.restart,
          status: this.updates.hasOpenTerminals() ? about.installsOnCloseWithTerminals : about.installsOnClose,
          busy: this.updates.restarting(),
          run: () => void this.updates.restart(),
        };
      case 'checkFailed':
        return { button: about.check, status: failureText(moment.error), run: check };
      case 'updateFailed':
        return { button: about.check, status: failureText(moment.error), run: check };
    }
  });

  constructor() {
    readAppName().then(
      (name) => this.name.set(name),
      () => this.name.set(null),
    );
    readAppVersion().then(
      (version) => this.version.set(version),
      () => this.version.set(null),
    );
  }

  protected runUpdate(): void {
    const { busy, run } = this.update();
    if (!busy) {
      run?.();
    }
  }

  protected open(event: Event, url: string): void {
    event.preventDefault();
    this.openLink(url);
  }

  private openLink(url: string): void {
    void openWebLink(url).catch(() => undefined);
  }
}
