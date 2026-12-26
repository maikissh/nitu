export function menuStart(pointer: number, size: number, viewport: number): number {
  const start = pointer + size <= viewport ? pointer : pointer - size;
  return Math.max(0, Math.min(start, viewport - size));
}
