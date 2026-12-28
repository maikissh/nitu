import { Injectable, signal } from '@angular/core';

import { SearchMode } from '../components/search-panel/search-panel';

@Injectable({ providedIn: 'root' })
export class SearchRequests {
  readonly mode = signal<SearchMode | null>(null);
}
