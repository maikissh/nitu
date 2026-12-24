import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { DRAFT_FAILURE, formatLoadProblem } from './app-load-problem';
import { DataStore } from './data/data-store';
import { SearchWindow } from './features/search/components/search-window/search-window';
import { Icon } from './shared/icon/icon';

@Component({
  selector: 'nt-root',
  imports: [Icon, RouterOutlet, SearchWindow],
  templateUrl: './app.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'l-app' },
})
export class App {
  private readonly store = inject(DataStore);

  protected readonly noticeMessage = computed(() => {
    const problem = this.store.loadProblem();
    if (this.store.draftFailed()) {
      return DRAFT_FAILURE;
    }
    return problem ? formatLoadProblem(problem) : null;
  });
}
