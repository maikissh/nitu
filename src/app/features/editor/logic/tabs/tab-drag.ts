import { Injectable, signal } from '@angular/core';

import { SplitDirection } from '../../../../data/models';

const EDGE_SHARE = 0.3;

export interface TabDrop {
  zone: string;
  index: number;
  split?: SplitDirection;
}

export interface DraggedTab {
  key: string;
  drop: TabDrop | null;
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

@Injectable({ providedIn: 'root' })
export class TabDrag {
  private readonly state = signal<DraggedTab | null>(null);

  readonly dragged = this.state.asReadonly();

  move(key: string, drop: TabDrop | null): void {
    this.state.set({ key, drop });
  }

  end(): void {
    this.state.set(null);
  }
}
