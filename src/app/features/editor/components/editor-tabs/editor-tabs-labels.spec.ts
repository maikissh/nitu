import { tabItems, tabLabels } from './editor-tabs-labels';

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

describe('tabItems', () => {
  const terminal = (id: string) => ({ kind: 'terminal' as const, id, cwd: '/p' });
  const claude = (id: string, title?: string) => ({
    ...terminal(id),
    agent: 'claude' as const,
    conversation: id,
    title,
  });

  it('names terminals after the shell and agents after their program', () => {
    const items = tabItems(['/p/a.ts', terminal('1'), claude('2', 'Menú')], 'fish');

    expect(items.map(({ name, icon, title }) => [name, icon, title])).toEqual([
      ['a.ts', 'file', '/p/a.ts'],
      ['fish', 'terminal', '/p'],
      ['Claude', 'claude', 'Menú\n/p'],
    ]);
  });

  it('puts the chosen name over the automatic one and out of the numbering', () => {
    const items = tabItems([{ ...terminal('1'), name: 'server' }, terminal('2'), { ...claude('3'), name: 'review' }], 'zsh');

    expect(items.map((item) => item.name)).toEqual(['server', 'zsh', 'review']);
  });

  it('numbers only those of the same kind', () => {
    const items = tabItems([terminal('1'), claude('2'), terminal('3'), claude('4')], 'zsh');

    expect(items.map((item) => item.name)).toEqual(['zsh 1', 'Claude 1', 'zsh 2', 'Claude 2']);
  });

  it('names a shell after the agent typed in it', () => {
    const items = tabItems([terminal('1'), claude('2')], 'fish', new Map([['1', 'claude']]));

    expect(items.map(({ name, icon }) => [name, icon])).toEqual([
      ['Claude 1', 'claude'],
      ['Claude 2', 'claude'],
    ]);
  });
});

describe('tabItems with a diff tab', () => {
  it('names it after its file, with the icon of changes and its own key', () => {
    const items = tabItems(['/p/a.ts', { kind: 'diff', path: '/p/a.ts' }], 'zsh');

    expect(items.map(({ key, name, folder, icon, title, diff }) => [key, name, folder, icon, title, diff])).toEqual([
      ['/p/a.ts', 'a.ts', null, 'file', '/p/a.ts', false],
      ['diff', 'a.ts', null, 'file-diff', 'Cambios: /p/a.ts', true],
    ]);
  });
});

describe('tabItems with a CMD terminal', () => {
  const terminal = (id: string) => ({ kind: 'terminal' as const, id, cwd: '/p' });
  const cmd = (id: string) => ({ ...terminal(id), shell: 'cmd' as const });
  const names = (...tabs: Parameters<typeof tabItems>) => tabItems(...tabs).map((item) => item.name);

  it('is called cmd, numbered apart from PowerShell', () => {
    expect(names([cmd('1')], 'pwsh')).toEqual(['cmd']);
    expect(names([cmd('1'), terminal('2'), cmd('3')], 'pwsh')).toEqual(['cmd 1', 'pwsh', 'cmd 2']);
  });

  it('gives way to a chosen name, a label and the agent typed in it', () => {
    expect(names([{ ...cmd('1'), name: 'server' }], 'pwsh')).toEqual(['server']);
    expect(names([{ ...cmd('1'), label: 'build' }], 'pwsh')).toEqual(['build']);
    expect(names([cmd('1')], 'pwsh', new Map([['1', 'claude']]))).toEqual(['Claude']);
  });
});
