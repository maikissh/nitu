import { formatLoadProblem } from './app-load-problem';

describe('formatLoadProblem', () => {
  it('says where the damaged data was set aside, with Linux and Windows paths', () => {
    for (const backupPath of ['/home/ana/mis datos/data.json', 'C:\\Users\\Ana\\data.json']) {
      expect(formatLoadProblem({ kind: 'damaged', backupPath })).toContain(backupPath);
    }
  });

  it('warns that nothing will be saved when the data cannot be read', () => {
    const message = formatLoadProblem({ kind: 'unreadable', reason: 'sin permiso' });

    expect(message).toContain('sin permiso');
    expect(message).toContain('no se guardará nada');
  });
});
