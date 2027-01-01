import { computed, signal } from '@angular/core';

import { FolderEntry } from '../../../../../data/models';
import { FolderListing, sortEntries } from './file-tree-rows';

export class FileTreeListings {
  private readonly state = signal<ReadonlyMap<string, FolderListing>>(new Map());
  private readonly requests = new Map<string, number>();
  private requestCount = 0;

  readonly byPath = computed<ReadonlyMap<string, FolderListing>>(
    () =>
      new Map(
        [...this.state()].map(([path, listing]) => [
          path,
          listing.kind === 'loaded' ? { ...listing, entries: sortEntries(listing.entries) } : listing,
        ]),
      ),
  );

  constructor(
    private readonly read: (path: string) => Promise<FolderEntry[]>,
    private readonly isViewed: (path: string) => boolean,
  ) {}

  isLoading(path: string): boolean {
    return this.requests.has(path);
  }

  async load(path: string): Promise<void> {
    const request = ++this.requestCount;
    this.requests.set(path, request);
    let listing: FolderListing;
    try {
      listing = { kind: 'loaded', entries: await this.read(path) };
    } catch (error) {
      listing = { kind: 'failed', reason: error };
    }
    if (this.requests.get(path) !== request) {
      return;
    }
    this.requests.delete(path);
    if (this.isViewed(path)) {
      this.state.update((listings) => new Map(listings).set(path, listing));
    }
  }

  keep(isKept: (path: string) => boolean): void {
    this.state.update((listings) => new Map([...listings].filter(([path]) => isKept(path))));
  }
}
