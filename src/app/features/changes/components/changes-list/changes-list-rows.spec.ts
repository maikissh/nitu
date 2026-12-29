import { useLocale } from '../../../../texts/texts';
import { buildChangeRows } from './changes-list-rows';

describe('buildChangeRows', () => {
  afterEach(() => useLocale('es'));

  it('orders by the active language', () => {
    const order = () =>
      buildChangeRows('/code', [
        { path: '/code/ña.ts', previousPath: null, kind: 'new', lines: null },
        { path: '/code/nz.ts', previousPath: null, kind: 'new', lines: null },
      ]).map((row) => row.name);
    expect(order()).toEqual(['nz.ts', 'ña.ts']);

    useLocale('en');
    expect(order()).toEqual(['ña.ts', 'nz.ts']);
  });

  it('orders by path and splits each one into name and folder', () => {
    const rows = buildChangeRows('/code', [
      { path: '/code/src/b10.ts', previousPath: null, kind: 'new', lines: null },
      { path: '/code/src/b2.ts', previousPath: null, kind: 'deleted', lines: { added: 0, removed: 3 } },
      { path: '/code/a.ts', previousPath: null, kind: 'modified', lines: { added: 1, removed: 1 } },
    ]);

    expect(rows.map((row) => [row.name, row.folder, row.letter, row.lines])).toEqual([
      ['a.ts', '', 'M', '+1 −1'],
      ['b2.ts', 'src', 'D', '+0 −3'],
      ['b10.ts', 'src', 'U', ''],
    ]);
    expect(rows.map((row) => row.description)).toEqual([
      'modificado, 1 línea añadida, 1 quitada',
      'borrado, 0 líneas añadidas, 3 quitadas',
      'nuevo',
    ]);
  });

  it('says the previous name of a renamed file, also with Windows paths', () => {
    const [row] = buildChangeRows('C:\\code', [
      {
        path: 'C:\\code\\src\\new name.ts',
        previousPath: 'C:\\code\\old.ts',
        kind: 'modified',
        lines: { added: 2, removed: 0 },
      },
    ]);

    expect(row.folder).toBe('src');
    expect(row.title).toBe('Antes: old.ts');
    expect(row.description).toBe('modificado, antes old.ts, 2 líneas añadidas, 0 quitadas');
  });
});
