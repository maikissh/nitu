const EXTRA_ROWS = 10;
const UNMEASURED_ROWS = 50;

export function visibleIndexes(
  count: number,
  rowSize: number,
  scrollTop: number,
  viewportSize: number,
  keptIndex: number,
): number[] {
  const first = rowSize ? Math.floor(scrollTop / rowSize) - EXTRA_ROWS : 0;
  const last = rowSize
    ? Math.ceil((scrollTop + viewportSize) / rowSize) + EXTRA_ROWS
    : UNMEASURED_ROWS;
  const start = Math.max(0, Math.min(first, count));
  const indexes = Array.from(
    { length: Math.max(0, Math.min(last, count) - start) },
    (_, offset) => start + offset,
  );
  if (keptIndex >= 0 && keptIndex < count && !indexes.includes(keptIndex)) {
    indexes.push(keptIndex);
    indexes.sort((a, b) => a - b);
  }
  return indexes;
}

export function scrollTopShowing(
  index: number,
  rowSize: number,
  scrollTop: number,
  viewportSize: number,
): number {
  return Math.max((index + 1) * rowSize - viewportSize, Math.min(scrollTop, index * rowSize));
}

export function anchoredScrollTop(
  previousIds: readonly string[],
  ids: readonly string[],
  rowSize: number,
  scrollTop: number,
): number {
  if (!rowSize || scrollTop <= 0) {
    return scrollTop;
  }
  const first = Math.floor(scrollTop / rowSize);
  const index = ids.indexOf(previousIds[first]);
  return index < 0 ? scrollTop : scrollTop + (index - first) * rowSize;
}
