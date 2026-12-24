export function searchKeyTarget(
  count: number,
  index: number,
  key: string,
  page: number,
): number | null {
  const steps: Record<string, number> = { ArrowUp: -1, ArrowDown: 1, PageUp: -page, PageDown: page };
  if (!Object.hasOwn(steps, key)) {
    return null;
  }
  return Math.max(0, Math.min(index + steps[key], count - 1));
}
