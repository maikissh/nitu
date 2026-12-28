import { AppData } from '../models';
import { DEFAULT_PANEL_WIDTH } from '../projects/workspace/panel-widths';

export const DATA_VERSION = 1;

export function createInitialData(): AppData {
  return {
    version: DATA_VERSION,
    theme: 'dark',
    panelWidths: { projects: DEFAULT_PANEL_WIDTH, files: DEFAULT_PANEL_WIDTH },
    projects: [],
    activeProject: null,
  };
}
