import { AppData, PanelSide } from '../models';

export const DEFAULT_PANEL_WIDTH = 22;
export const MIN_PANEL_WIDTH = 12;
export const MAX_PANEL_WIDTH = 40;

export function isPanelWidth(value: unknown): value is number {
  return typeof value === 'number' && value >= MIN_PANEL_WIDTH && value <= MAX_PANEL_WIDTH;
}

export function setPanelWidth(data: AppData, side: PanelSide, width: number): AppData | null {
  return isPanelWidth(width)
    ? { ...data, panelWidths: { ...data.panelWidths, [side]: width } }
    : null;
}
