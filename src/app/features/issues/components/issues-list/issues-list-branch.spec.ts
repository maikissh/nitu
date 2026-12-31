import { buildIssueBranchName } from './issues-list-branch';

describe('buildIssueBranchName', () => {
  it('joins the number and the title in lower case, without accents, with hyphens', () => {
    expect(buildIssueBranchName({ number: 42, title: 'Exportar CSV' })).toBe('42-exportar-csv');
    expect(buildIssueBranchName({ number: 7, title: '  ¿Añadir la versión «2.0»?  ' })).toBe('7-anadir-la-version-2-0');
  });

  it('cuts long titles between words', () => {
    const name = buildIssueBranchName({ number: 3, title: 'Permitir exportar todos los datos del proyecto en un fichero' });

    expect(name).toBe('3-permitir-exportar-todos-los-datos-del');
    expect(buildIssueBranchName({ number: 3, title: 'x'.repeat(60) })).toBe(`3-${'x'.repeat(38)}`);
  });

  it('is only the number when the title gives no letters', () => {
    expect(buildIssueBranchName({ number: 5, title: '¡…! 日本' })).toBe('5');
  });
});
