import { tabLabels } from './editor-tabs-labels';

describe('tabLabels', () => {
  it('shows only the name when it is not repeated', () => {
    expect(tabLabels(['/p/src/a.ts', '/p/src/b.ts'])).toEqual([
      { path: '/p/src/a.ts', name: 'a.ts', folder: null },
      { path: '/p/src/b.ts', name: 'b.ts', folder: null },
    ]);
  });

  it('adds the folder to repeated names', () => {
    const labels = tabLabels(['/p/app/index.ts', '/p/lib/index.ts', '/p/lib/a.ts']);
    expect(labels.map((label) => label.folder)).toEqual(['app', 'lib', null]);
  });

  it('adds more folders while they are still equal', () => {
    const labels = tabLabels(['/p/one/src/index.ts', '/p/two/src/index.ts']);
    expect(labels.map((label) => label.folder)).toEqual(['one/src', 'two/src']);
  });

  it('keeps the whole path of the folder when it ends like a longer one', () => {
    const labels = tabLabels(['/src/index.ts', '/p/src/index.ts']);
    expect(labels.map((label) => label.folder)).toEqual(['/src', 'p/src']);
  });

  it('understands Windows paths', () => {
    const labels = tabLabels(['C:\\p\\my app\\index.ts', 'C:\\p\\lib\\index.ts']);
    expect(labels.map((label) => label.folder)).toEqual(['my app', 'lib']);
  });

  it('accepts no tabs', () => {
    expect(tabLabels([])).toEqual([]);
  });
});
