import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, output, signal } from '@angular/core';

import { GithubProblem } from '../../../../data/issues/github-issues';
import { openWebLink } from '../../../../data/terminals/session/web-links';
import { Button } from '../../../../shared/button/button';
import { Icon } from '../../../../shared/icon/icon';
import { texts } from '../../../../texts/texts';

interface Help {
  command?: string;
  install?: boolean;
}

const HELP: Record<GithubProblem, Help> = {
  'no-repository': {},
  'no-remote': {},
  'no-gh': { install: true },
  'no-session': { command: 'gh auth login' },
  'no-scope': { command: 'gh auth refresh -s project' },
};

const COPIED_MS = 2000;

export const GH_WEBSITE = 'https://cli.github.com';

@Component({
  selector: 'nt-github-access',
  imports: [Button, Icon],
  templateUrl: './github-access.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'c-empty' },
})
export class GithubAccess {
  readonly problem = input.required<GithubProblem>();
  readonly canOpenTerminal = input(false);
  readonly checking = input(false);
  readonly commandChosen = output<string>();
  readonly rechecked = output<void>();

  protected readonly texts = texts;
  protected readonly help = computed(() => HELP[this.problem()]);
  protected readonly website = GH_WEBSITE;
  protected readonly shownCommand = computed(
    () => this.help().command ?? (this.problem() === 'no-remote' ? texts().issues.addRemote : null),
  );

  private copiedTimer: ReturnType<typeof setTimeout> | undefined;
  protected readonly copyState = signal<'copied' | 'failed' | null>(null);
  protected readonly copyLabel = computed(() => {
    const { copyCommand, copied, notCopied } = texts().issues;
    const state = this.copyState();
    return state === 'copied' ? copied : state === 'failed' ? notCopied : copyCommand;
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.copiedTimer));
  }

  protected async copy(command: string): Promise<void> {
    clearTimeout(this.copiedTimer);
    try {
      await navigator.clipboard.writeText(command);
      this.copyState.set('copied');
      this.copiedTimer = setTimeout(() => this.copyState.set(null), COPIED_MS);
    } catch {
      this.copyState.set('failed');
    }
  }

  protected recheck(): void {
    if (!this.checking()) {
      this.rechecked.emit();
    }
  }

  protected openWebsite(event: Event): void {
    event.preventDefault();
    void openWebLink(GH_WEBSITE).catch(() => undefined);
  }
}
