import { ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';
import { Router } from '@angular/router';

import { ProjectsStore } from '../../../../data/store/projects-store';

import { OpenFolderButton } from '../../components/open-folder-button/open-folder-button';

@Component({
  imports: [OpenFolderButton],
  templateUrl: './home.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'l-page l-page--column l-page--align-items-center l-page--justify-content-center l-page--gap-6', role: 'main' },
})
export class Home {
  constructor() {
    const projectsStore = inject(ProjectsStore);
    const router = inject(Router);
    effect(() => {
      if (projectsStore.projects().length > 0) {
        void router.navigateByUrl('/workspace');
      }
    });
  }
}
