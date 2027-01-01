export const FONT_SIZES: readonly number[] = [10, 12, 14, 16, 18, 20, 22, 24];

export const DEFAULT_FONT_SIZE = 14;

export function isFontSize(value: unknown): value is number {
  return FONT_SIZES.includes(value as number);
}

export function fontSizeKey(size: number): number {
  return FONT_SIZES.indexOf(size) + 1;
}
