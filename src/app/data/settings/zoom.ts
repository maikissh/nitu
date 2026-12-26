import { AppData } from '../models';

export const DEFAULT_ZOOM = 1;
const ZOOM_STEPS = [0.25, 0.33, 0.5, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4, 5];

export type ZoomChange = 'in' | 'out' | 'reset';

export function isZoom(value: unknown): value is number {
  return typeof value === 'number' && value >= ZOOM_STEPS[0] && value <= ZOOM_STEPS.at(-1)!;
}

export function changeZoom(data: AppData, change: ZoomChange): AppData | null {
  const current = data.zoom ?? DEFAULT_ZOOM;
  const zoom = nextZoom(current, change);
  return zoom === current ? null : { ...data, zoom };
}

function nextZoom(current: number, change: ZoomChange): number {
  if (change === 'reset') {
    return DEFAULT_ZOOM;
  }
  const next =
    change === 'in'
      ? ZOOM_STEPS.find((step) => step > current)
      : ZOOM_STEPS.filter((step) => step < current).at(-1);
  return next ?? current;
}

export function setWheelZoom(data: AppData, wheelZoom: boolean): AppData | null {
  return { ...data, wheelZoom };
}
