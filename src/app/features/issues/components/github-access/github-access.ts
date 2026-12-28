import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

import { GithubProblem } from '../../../../data/issues/github-issues';
import { openWebLink } from '../../../../data/terminals/session/web-links';
import { Button } from '../../../../shared/button/button';
import { Icon } from '../../../../shared/icon/icon';

interface Help {
  message: string;
  command?: string;
  install?: boolean;
}

const HELP: Record<GithubProblem, Help> = {
  'no-repository': {
    message: 'Esta carpeta no es un repositorio de git. Las issues necesitan uno con el remoto «origin» en GitHub.',
  },
  'no-remote': {
    message: 'Este repositorio no tiene un remoto «origin» en GitHub. Añádelo con «git remote add origin <dirección>».',
  },
  'no-gh': { message: 'No se encuentra gh, la herramienta de GitHub. Instálala y vuelve a comprobar.', install: true },
  'no-session': { message: 'No hay ninguna sesión de GitHub iniciada en gh.', command: 'gh auth login' },
  'no-scope': {
    message: 'A tu sesión de gh le falta el permiso «project», el de los tableros.',
    command: 'gh auth refresh -s project',
  },
};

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
  readonly commandChosen = output<string>();
  readonly rechecked = output<void>();

  protected readonly help = computed(() => HELP[this.problem()]);
  protected readonly website = GH_WEBSITE;

  protected openWebsite(event: Event): void {
    event.preventDefault();
    void openWebLink(GH_WEBSITE).catch(() => undefined);
  }
}
