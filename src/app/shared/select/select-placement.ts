export interface SelectAnchor {
  top: number;
  bottom: number;
  right: number;
  width: number;
}

export interface SelectPlacement {
  left: number;
  top: number;
  blockSize: number;
}

export function placeSelectList(
  anchor: SelectAnchor,
  list: { width: number; height: number },
  viewport: { width: number; height: number },
  gap: number,
): SelectPlacement {
  const below = viewport.height - anchor.bottom - 2 * gap;
  const above = anchor.top - 2 * gap;
  const opensUp = list.height > below && above > below;
  const blockSize = Math.max(0, Math.min(list.height, opensUp ? above : below));
  const left = Math.max(gap, Math.min(anchor.right - list.width, viewport.width - list.width - gap));
  return { left, top: opensUp ? anchor.top - gap - blockSize : anchor.bottom + gap, blockSize };
}
