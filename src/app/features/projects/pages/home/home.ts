import { ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';
import { Router } from '@angular/router';

import { DataStore } from '../../../../data/data-store';

import { ShortcutList } from '../../../../shared/shortcut-list/shortcut-list';
import { OpenFolderButton } from '../../components/open-folder-button/open-folder-button';

@Component({
  imports: [OpenFolderButton, ShortcutList],
  templateUrl: './home.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'l-page l-page--column l-page--align-items-center l-page--justify-content-center l-page--gap-6', role: 'main' },
})
export class Home {
  constructor() {
    const store = inject(DataStore);
    const router = inject(Router);
    effect(() => {
      if (store.projects().length > 0) {
        void router.navigateByUrl('/workspace');
      }
    });
  }
}
