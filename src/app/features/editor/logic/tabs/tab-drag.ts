import { EnvironmentInjector, Injectable, afterNextRender, inject, signal } from '@angular/core';

import { SplitDirection } from '../../../../data/models';

const EDGE_SHARE = 0.3;
const LANDING_LIMIT_MS = 500;
const SCROLL_EDGE = 32;
const SCROLL_STEP = 8;

export interface TabDrop {
  zone: string;
  index: number;
  split?: SplitDirection;
}

export interface DraggedTab {
  key: string;
  from: string;
  fromIndex: number;
  room: number;
  drop: TabDrop | null;
}

export interface Span {
  left: number;
  width: number;
}

export function splitEdge(
  box: { left: number; top: number; width: number; height: number },
  x: number,
  y: number,
): SplitDirection | null {
  const right = (x - box.left) / box.width - (1 - EDGE_SHARE);
  const down = (y - box.top) / box.height - (1 - EDGE_SHARE);
  if (right < 0 && down < 0) {
    return null;
  }
  return right >= down ? 'right' : 'down';
}

export function edgeScroll({ left, width }: Span, x: number): number {
  if (x < left + SCROLL_EDGE) {
    return -SCROLL_STEP;
  }
  return x > left + width - SCROLL_EDGE ? SCROLL_STEP : 0;
}

export function sortIndex(others: readonly Span[], from: number, dragged: Span): number {
  const middle = ({ left, width }: Span) => left + width / 2;
  const before = others.slice(0, from).findIndex((other) => dragged.left < middle(other));
  if (before >= 0) {
    return before;
  }
  const passed = others.slice(from).filter((other) => dragged.left + dragged.width > middle(other));
  return from + passed.length;
}

export function tabShift(position: number, gap: number | null, left: number | null): number {
  const opened = gap !== null && position >= gap ? 1 : 0;
  const closed = left !== null && position >= left ? 1 : 0;
  return opened - closed;
}

export function zoneGap(dragged: DraggedTab, zone: string): number | null {
  const { from, fromIndex, drop } = dragged;
  if (drop?.zone === zone && !drop.split) {
    return drop.index;
  }
  return zone === from && (!drop || drop.zone === zone) ? fromIndex : null;
}

@Injectable({ providedIn: 'root' })
export class TabDrag {
  private readonly injector = inject(EnvironmentInjector);
  private readonly state = signal<DraggedTab | null>(null);
  private readonly landingState = signal<string | null>(null);
  private ghost: HTMLElement | null = null;
  private grab = { x: 0, y: 0 };

  readonly dragged = this.state.asReadonly();
  readonly landing = this.landingState.asReadonly();

  lift(item: HTMLElement, tab: Omit<DraggedTab, 'drop'>, x: number, y: number): void {
    this.clear();
    const box = item.getBoundingClientRect();
    this.grab = { x: x - box.left, y: y - box.top };
    const copy = item.cloneNode(true) as HTMLElement;
    copy.removeAttribute('data-key');
    copy.querySelectorAll('[id]').forEach((each) => each.removeAttribute('id'));
    const ghost = document.createElement('div');
    ghost.className = 'editor-tabs editor-tabs--ghost';
    ghost.inert = true;
    ghost.setAttribute('aria-hidden', 'true');
    ghost.append(copy);
    this.ghost = ghost;
    this.place(box.left, box.top);
    document.body.append(ghost);
    this.state.set({ ...tab, drop: null });
  }

  follow(x: number, y: number): Span {
    this.place(x - this.grab.x, y - this.grab.y);
    return { left: x - this.grab.x, width: this.ghost?.offsetWidth ?? 0 };
  }

  move(drop: TabDrop | null): void {
    this.state.update((dragged) => dragged && { ...dragged, drop });
  }

  settle(dragged: DraggedTab): void {
    if (this.state() !== dragged) {
      return;
    }
    this.landingState.set(dragged.key);
    this.state.set(null);
    afterNextRender(() => void this.fly(dragged.key), { injector: this.injector });
  }

  async back(): Promise<void> {
    const dragged = this.state();
    if (!dragged) {
      return;
    }
    const returning = { ...dragged, drop: null };
    this.state.set(returning);
    if ((await this.fly(dragged.key)) && this.state() === returning) {
      this.state.set(null);
    }
  }

  clear(): void {
    this.ghost?.remove();
    this.ghost = null;
    this.state.set(null);
    this.landingState.set(null);
  }

  private async fly(key: string): Promise<boolean> {
    const ghost = this.ghost;
    if (!ghost) {
      return true;
    }
    const target = document.querySelector(`.editor-tabs__item[data-key="${CSS.escape(key)}"]`);
    if (target) {
      const { left, top } = target.getBoundingClientRect();
      ghost.classList.add('editor-tabs--landing');
      this.place(left, top);
      const moves = (ghost.getAnimations?.() ?? []).map((move) => move.finished);
      await Promise.race([
        Promise.allSettled(moves),
        new Promise((done) => setTimeout(done, LANDING_LIMIT_MS)),
      ]);
    }
    if (this.ghost !== ghost) {
      return false;
    }
    ghost.remove();
    this.ghost = null;
    this.landingState.set(null);
    return true;
  }

  private place(x: number, y: number): void {
    this.ghost?.style.setProperty('--editor-tabs-ghost-x', `${x}px`);
    this.ghost?.style.setProperty('--editor-tabs-ghost-y', `${y}px`);
  }
}
