import { Project, Zone } from '../../../../data/models';
import { dropIndex } from '../../../../data/projects/workspace/drop-index';
import { allowedIndex, zonesOf } from '../../../../data/projects/workspace/zones';
import { DraggedTab, Span, TabDrop, sortIndex, splitEdge } from './tab-drag';

export function barDrop(bar: HTMLElement, dragged: DraggedTab, ghost: Span): TabDrop {
  const list = bar.querySelector<HTMLElement>('.editor-tabs__list')!;
  const start = list.getBoundingClientRect().left - list.scrollLeft;
  const others = [...list.querySelectorAll<HTMLElement>('.editor-tabs__item')]
    .filter((item) => item.dataset['key'] !== dragged.key)
    .map((item) => ({ left: start + item.offsetLeft, width: item.offsetWidth }));
  const zone = bar.dataset['zoneBar']!;
  const index =
    zone === dragged.from
      ? sortIndex(others, dragged.fromIndex, ghost)
      : dropIndex(
          others.map((other) => other.left + other.width / 2),
          ghost.left + ghost.width / 2,
        );
  return { zone, index };
}

export function bodyDrop(
  zones: readonly Zone[],
  key: string,
  x: number,
  y: number,
  full: boolean,
): TabDrop | null {
  const body = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-zone-body]');
  const zone = zones.find((each) => each.id === body?.dataset['zoneBody']);
  if (!body || !zone) {
    return null;
  }
  const source = zones.find((each) => each.tabs.includes(key));
  const emptied = source?.tabs.length === 1;
  const split = splitEdge(body.getBoundingClientRect(), x, y);
  const index = zone.tabs.filter((tab) => tab !== key).length;
  if (split && !(source === zone && emptied) && (emptied || !full)) {
    return { zone: zone.id, index, split };
  }
  return source === zone ? null : { zone: zone.id, index };
}

export function allowedDrop(project: Project, key: string, drop: TabDrop): TabDrop {
  if (drop.split) {
    return drop;
  }
  const zone = zonesOf(project).find((each) => each.id === drop.zone)!;
  const others = zone.tabs.filter((tab) => tab !== key);
  return { ...drop, index: allowedIndex(project.tabs, others, key, drop.index) };
}
