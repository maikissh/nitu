export function dropIndex(middles: readonly number[], pointer: number): number {
  return middles.filter((middle) => middle < pointer).length;
}
