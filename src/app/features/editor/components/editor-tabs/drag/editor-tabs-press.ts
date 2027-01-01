import { DRAG_THRESHOLD } from '../../../../../shared/drag/drag-threshold';
import { edgeScroll } from '../../../logic/tabs/tab-drag';
import { allowedDrop, barDrop, bodyDrop } from '../../../logic/tabs/tab-drop';
import { Zone } from '../../../../../data/models';
import { ProjectsStore } from '../../../../../data/store/projects-store';
import { TabsStore } from '../../../../../data/store/tabs-store';
import { TabDrag } from '../../../logic/tabs/tab-drag';

export interface PressHost {
  zone: () => string;
  zones: () => Zone[];
  full: () => boolean;
  list: () => HTMLElement;
  listed: () => readonly { key: string }[];
  saved: (saved: boolean) => void;
}

export class EditorTabsPress {
  private press: { key: string; x: number; y: number } | null = null;
  private scrollFrame: number | undefined;
  dragged = false;

  constructor(
    private readonly drag: TabDrag,
    private readonly projectsStore: ProjectsStore,
    private readonly tabsStore: TabsStore,
    private readonly host: PressHost,
  ) {}

  get pressing(): boolean {
    return this.press !== null;
  }

  startPress(event: PointerEvent, key: string): void {
    this.dragged = false;
    if (event.button !== 0) {
      return;
    }
    this.press = { key, x: event.clientX, y: event.clientY };
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  }

  movePress(event: PointerEvent): void {
    const press = this.press;
    const far =
      !!press && Math.hypot(event.clientX - press.x, event.clientY - press.y) >= DRAG_THRESHOLD;
    if (!press || (!this.drag.dragged() && !far)) {
      return;
    }
    this.dragged = true;
    if (!this.drag.dragged()) {
      this.lift(event.currentTarget as HTMLElement, press);
    }
    this.dragOver(press.key, event.clientX, event.clientY);
  }

  private dragOver(key: string, x: number, y: number): void {
    this.stopScrolling();
    const ghost = this.drag.follow(x, y);
    const bar = document
      .elementsFromPoint(x, y)
      .find((each) => !each.closest('.editor-tabs__item--dragged'))
      ?.closest<HTMLElement>('[data-zone-bar]');
    const zones = this.host.zones();
    const drop = bar
      ? barDrop(bar, this.drag.dragged()!, ghost)
      : bodyDrop(zones, key, x, y, this.host.full());
    this.drag.move(drop && allowedDrop(this.projectsStore.activeProject()!, key, drop));
    if (bar) {
      this.scrollNear(bar, key, x, y);
    }
  }

  private scrollNear(bar: HTMLElement, key: string, x: number, y: number): void {
    const list = bar.querySelector<HTMLElement>('.editor-tabs__list')!;
    const before = list.scrollLeft;
    list.scrollLeft += edgeScroll(list.getBoundingClientRect(), x);
    if (list.scrollLeft !== before) {
      this.scrollFrame = requestAnimationFrame(() => this.dragOver(key, x, y));
    }
  }

  private stopScrolling(): void {
    if (this.scrollFrame !== undefined) {
      cancelAnimationFrame(this.scrollFrame);
      this.scrollFrame = undefined;
    }
  }

  async endPress(): Promise<void> {
    this.stopScrolling();
    const dragged = this.press && this.drag.dragged();
    this.press = null;
    if (!dragged) {
      return;
    }
    const project = this.projectsStore.activeProject();
    if (!project || !dragged.drop) {
      await this.drag.back();
      return;
    }
    const { zone, index, split } = dragged.drop;
    const saved = split
      ? await this.tabsStore.splitWithTab(project.path, zone, split, crypto.randomUUID(), dragged.key)
      : await this.tabsStore.moveTab(project.path, dragged.key, zone, index);
    this.host.saved(saved);
    this.drag.settle(dragged);
  }

  cancelPress(): void {
    this.stopScrolling();
    if (this.press) {
      this.press = null;
      void this.drag.back();
    }
  }

  private lift(tab: HTMLElement, press: { key: string; x: number; y: number }): void {
    const item = tab.closest<HTMLElement>('.editor-tabs__item')!;
    const gap = parseFloat(getComputedStyle(this.host.list()).columnGap) || 0;
    const fromIndex = this.host.listed().findIndex((each) => each.key === press.key);
    const room = item.offsetWidth + gap;
    this.drag.lift(item, { key: press.key, from: this.host.zone(), fromIndex, room }, press.x, press.y);
  }
}
