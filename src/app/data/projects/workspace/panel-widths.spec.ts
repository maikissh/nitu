import { createInitialData } from '../../storage/initial-data';
import { isPanelWidth, setPanelWidth, togglePanel } from './panel-widths';

describe('isPanelWidth', () => {
  it('accepts only numbers between the limits', () => {
    expect([12, 22.5, 40].every(isPanelWidth)).toBe(true);
    expect([11.9, 40.1, NaN, Infinity, '22', null].some(isPanelWidth)).toBe(false);
  });
});

describe('setPanelWidth', () => {
  it('changes one side without touching the input', () => {
    const data = createInitialData();

    expect(setPanelWidth(data, 'files', 30)?.panelWidths).toEqual({ projects: 22, files: 30 });
    expect(data).toEqual(createInitialData());
  });

  it('rejects a width that would hide a block or the center', () => {
    for (const width of [0, 11, 41, NaN]) {
      expect(setPanelWidth(createInitialData(), 'projects', width)).toBeNull();
    }
  });
});

describe('togglePanel', () => {
  it('hides and shows a panel without changing the input', () => {
    const data = createInitialData();
    const hidden = togglePanel(data, 'files');

    expect(hidden.hiddenPanels).toEqual(['files']);
    expect(togglePanel(hidden, 'projects').hiddenPanels).toEqual(['files', 'projects']);
    expect(togglePanel(hidden, 'files').hiddenPanels).toEqual([]);
    expect(data.hiddenPanels).toBeUndefined();
  });
});
