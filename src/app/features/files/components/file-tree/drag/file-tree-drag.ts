import { signal } from '@angular/core';

import { DRAG_THRESHOLD } from '../../../../../shared/drag/drag-threshold';
import { dropFolder, edgeStep } from './file-tree-drop';
import { TreeRow } from '../rows/file-tree-rows';

const TICK_MS = 50;
export const EXPAND_AFTER_MS = 600;

export interface Entry {
  path: string;
  name: string;
  isFolder: boolean;
}

export interface Dragged {
  source: Entry;
  folder: string | null;
  x: number;
  y: number;
}

export interface DragHost {
  tree(): HTMLElement;
  root(): string | null;
  rows(): readonly TreeRow[];
  rowSize(): number;
  expand(folder: string): void;
  drop(source: Entry, folder: string): void;
}

export class FileTreeDrag {
  private readonly state = signal<Dragged | null>(null);
  private stop: (() => void) | null = null;
  private timer: ReturnType<typeof setInterval> | undefined;
  private hovered: { path: string; since: number } | null = null;
  private dragged = false;

  readonly current = this.state.asReadonly();

  constructor(private readonly host: DragHost) {}

  press(event: PointerEvent, source: Entry): void {
    this.cancel();
    this.dragged = false;
    if (event.button !== 0) {
      return;
    }
    const start = { x: event.clientX, y: event.clientY };
    const move = (moved: PointerEvent) => {
      const far = Math.hypot(moved.clientX - start.x, moved.clientY - start.y) >= DRAG_THRESHOLD;
      if (this.state() || far) {
        this.follow(source, moved.clientX, moved.clientY, moved.pointerId);
      }
    };
    const release = () => {
      const drag = this.state();
      this.cancel();
      if (drag?.folder) {
        this.host.drop(drag.source, drag.folder);
      }
    };
    const abort = () => this.cancel();
    const escape = (pressed: KeyboardEvent) => {
      if (pressed.key === 'Escape' && this.state()) {
        pressed.preventDefault();
        pressed.stopImmediatePropagation();
        this.cancel();
      }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', abort);
    window.addEventListener('blur', abort);
    window.addEventListener('keydown', escape, { capture: true });
    this.stop = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', abort);
      window.removeEventListener('blur', abort);
      window.removeEventListener('keydown', escape, { capture: true });
    };
  }

  cancel(): void {
    this.stop?.();
    this.stop = null;
    clearInterval(this.timer);
    this.timer = undefined;
    this.hovered = null;
    this.state.set(null);
  }

  consumeClick(): boolean {
    const dragged = this.dragged;
    this.dragged = false;
    return dragged;
  }

  private follow(source: Entry, x: number, y: number, pointer: number): void {
    if (!this.state()) {
      this.dragged = true;
      this.host.tree().setPointerCapture?.(pointer);
      this.timer = setInterval(() => this.tick(), TICK_MS);
    }
    this.aim(source, x, y);
  }

  private aim(source: Entry, x: number, y: number): void {
    const root = this.host.root();
    const over = this.rowAt(x, y);
    const folder = root === null || !over ? null : dropFolder(root, source.path, over.row);
    this.state.set({ source, folder, x, y });
    this.hover(over?.row ?? null, source);
  }

  private tick(): void {
    const drag = this.state();
    if (!drag) {
      return;
    }
    const tree = this.host.tree();
    const box = tree.getBoundingClientRect();
    const inside = drag.x >= box.left && drag.x <= box.right && drag.y >= box.top && drag.y <= box.bottom;
    const step = inside ? edgeStep(drag.y, box, this.host.rowSize()) : 0;
    if (step) {
      tree.scrollTop += step;
    }
    this.aim(drag.source, drag.x, drag.y);
    if (this.hovered && Date.now() - this.hovered.since >= EXPAND_AFTER_MS) {
      this.host.expand(this.hovered.path);
      this.hovered = null;
    }
  }

  private hover(row: TreeRow | null, source: Entry): void {
    const path =
      row?.kind === 'folder' && !row.expanded && row.id !== source.path ? row.id : null;
    if (path === null) {
      this.hovered = null;
    } else if (this.hovered?.path !== path) {
      this.hovered = { path, since: Date.now() };
    }
  }

  private rowAt(x: number, y: number): { row: TreeRow | null } | null {
    const element = document.elementFromPoint(x, y);
    if (!element || !this.host.tree().contains(element)) {
      return null;
    }
    const id = element.closest<HTMLElement>('.file-tree__row')?.id;
    return { row: id ? (this.host.rows()[Number(id.slice(id.lastIndexOf('-') + 1))] ?? null) : null };
  }
}
