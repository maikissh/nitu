export function changesListKeyTarget(count: number, index: number, key: string): number | null {
  const targets: Record<string, number> = {
    ArrowUp: index - 1,
    ArrowDown: index + 1,
    Home: 0,
    End: count - 1,
    Enter: index,
  };
  if (count === 0 || !Object.hasOwn(targets, key)) {
    return null;
  }
  return Math.min(Math.max(targets[key], 0), count - 1);
}
