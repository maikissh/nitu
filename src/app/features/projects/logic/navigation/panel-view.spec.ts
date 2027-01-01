import { PanelView } from './panel-view';

describe('PanelView', () => {
  it('starts on the files and goes back to them when a view is chosen again', () => {
    const panel = new PanelView();
    expect(panel.view()).toBe('files');

    panel.toggle('errors');
    expect(panel.view()).toBe('errors');
    panel.toggle('changes');
    expect(panel.view()).toBe('changes');
    panel.toggle('changes');

    expect(panel.view()).toBe('files');
  });
});
