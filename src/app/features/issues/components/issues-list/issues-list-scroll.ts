export class IssuesListScroll {
  private anchor: { root: string; id: string; offset: number } | null = null;
  private revealing: string | null = null;

  constructor(
    private readonly list: () => HTMLElement | undefined,
    private readonly root: () => string | null,
  ) {}

  revealNext(id: string): void {
    this.revealing = id;
  }

  remember(): void {
    const element = this.list()!;
    const top = element.getBoundingClientRect().top;
    const first = [...element.querySelectorAll('[role="treeitem"]')].find(
      (row) => row.getBoundingClientRect().bottom > top,
    );
    this.anchor = first
      ? { root: this.root() ?? '', id: first.id, offset: first.getBoundingClientRect().top - top }
      : null;
  }

  restore(): void {
    const element = this.list();
    if (!element || !this.anchor || this.anchor.root !== this.root() || element.scrollTop === 0) {
      return;
    }
    const row = element.querySelector(`#${this.anchor.id}`);
    if (row) {
      element.scrollTop +=
        row.getBoundingClientRect().top - element.getBoundingClientRect().top - this.anchor.offset;
    }
  }

  reveal(focus: () => void): void {
    const row = this.list()?.querySelector(`#issues-list-${this.revealing}`);
    if (row) {
      this.revealing = null;
      focus();
      row.scrollIntoView?.({ block: 'nearest' });
    }
  }
}
