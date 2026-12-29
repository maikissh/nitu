import { Injectable, signal } from '@angular/core';

export type SearchMode = 'name' | 'text';

@Injectable({ providedIn: 'root' })
export class SearchRequests {
  readonly mode = signal<SearchMode | null>(null);
}
