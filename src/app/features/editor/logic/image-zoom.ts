const ZOOM_STEPS = [1, 2, 4];

export function nextImageZoom(zoom: number): number {
  return ZOOM_STEPS.find((step) => step > zoom) ?? ZOOM_STEPS[0];
}
