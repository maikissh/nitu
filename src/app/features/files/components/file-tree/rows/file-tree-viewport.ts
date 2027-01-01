import { signal } from '@angular/core';

import { anchoredScrollTop, scrollTopShowing } from '../../../../../shared/list-window/list-window';

export class FileTreeViewport {
  private shownIds: string[] = [];
  private readonly scrollTopState = signal(0);
  private readonly sizeState = signal(0);
  private readonly rowSizeState = signal(0);

  readonly scrollTop = this.scrollTopState.asReadonly();
  readonly size = this.sizeState.asReadonly();
  readonly rowSize = this.rowSizeState.asReadonly();

  constructor(private readonly element: () => HTMLElement) {}

  keepAnchor(ids: string[]): void {
    const element = this.element();
    const top = anchoredScrollTop(this.shownIds, ids, this.rowSize(), element.scrollTop);
    this.shownIds = ids;
    if (top !== element.scrollTop) {
      element.scrollTop = top;
      this.scrollTopState.set(element.scrollTop);
    }
  }

  measureRow(): void {
    const row = this.element().querySelector<HTMLElement>('.file-tree__row');
    if (row?.offsetHeight) {
      this.rowSizeState.set(row.offsetHeight);
    }
  }

  observe(): () => void {
    const observer = new ResizeObserver(() => this.sizeState.set(this.element().clientHeight));
    observer.observe(this.element());
    return () => observer.disconnect();
  }

  onScroll(): void {
    this.scrollTopState.set(this.element().scrollTop);
  }

  reset(): void {
    this.shownIds = [];
    this.element().scrollTop = 0;
    this.scrollTopState.set(0);
  }

  reveal(index: number): void {
    const element = this.element();
    element.scrollTop = scrollTopShowing(index, this.rowSize(), element.scrollTop, element.clientHeight);
    this.scrollTopState.set(element.scrollTop);
  }
}
