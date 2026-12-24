export interface SizeRange {
  min: number;
  max: number;
}

export const KEY_STEP = 1;

function clampSize(size: number, range: SizeRange): number {
  return Math.round(Math.min(range.max, Math.max(range.min, size)) * 10) / 10;
}

export function sizeAfterDrag(
  start: number,
  offset: number,
  total: number,
  range: SizeRange,
): number {
  return total > 0 ? clampSize(start + (offset / total) * 100, range) : start;
}

export function sizeAfterKey(
  key: string,
  size: number,
  reversed: boolean,
  range: SizeRange,
): number | null {
  const step = reversed ? -KEY_STEP : KEY_STEP;
  switch (key) {
    case 'ArrowLeft':
      return clampSize(size - step, range);
    case 'ArrowRight':
      return clampSize(size + step, range);
    case 'Home':
      return range.min;
    case 'End':
      return range.max;
    default:
      return null;
  }
}
