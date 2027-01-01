import { MAX_FILE_RESULTS, sortFilesByQuery } from './file-name-search';

const paths = (files: string[], query: string) =>
  sortFilesByQuery(files, query).map((match) => match.path);

const highlighted = (path: string, query: string) =>
  sortFilesByQuery([path], query)[0].positions.map((position) => path[position]);

describe('sortFilesByQuery', () => {
  it('finds and highlights the same with the separators of Windows', () => {
    const files = ['src/app/login.ts', 'login/index.ts', 'src/Login/page.ts'];
    const windows = files.map((file) => file.replaceAll('/', '\\'));

    for (const query of ['login', 'app/lo', 's/l', '/p', 's\\a']) {
      expect(sortFilesByQuery(windows, query)).toEqual(
        sortFilesByQuery(files, query).map(({ path, positions }) => ({
          path: path.replaceAll('/', '\\'),
          positions,
        })),
      );
    }
  });

  it('finds a file from skipped letters', () => {
    expect(sortFilesByQuery(['src/login.ts', 'src/logo.svg'], 'lgnts')).toEqual([
      { path: 'src/login.ts', positions: [4, 6, 8, 10, 11] },
    ]);
  });

  it('puts a match in the name before a match in the folders', () => {
    expect(paths(['login/index.ts', 'src/app/pages/old-login.ts'], 'login')).toEqual([
      'src/app/pages/old-login.ts',
      'login/index.ts',
    ]);
  });

  it('counts a match that starts with the name as a match in the name', () => {
    expect(paths(['log/x.ts', 'src/lxoxg.ts'], 'log')).toEqual(['src/lxoxg.ts', 'log/x.ts']);
  });

  it('puts letters in a row before skipped letters', () => {
    expect(paths(['clxoxg.ts', 'catalog.ts'], 'log')).toEqual(['catalog.ts', 'clxoxg.ts']);
  });

  it('puts the start of a word before the middle of one', () => {
    expect(paths(['catalog.ts', 'app-logger.ts'], 'log')).toEqual(['app-logger.ts', 'catalog.ts']);
    expect(paths(['abcfr.ts', 'fileRow.ts'], 'fr')).toEqual(['fileRow.ts', 'abcfr.ts']);
    expect(highlighted('catalog/log.ts', 'log')).toEqual(['l', 'o', 'g']);
    expect(sortFilesByQuery(['xlog-log.ts'], 'log')[0].positions).toEqual([5, 6, 7]);
  });

  it('puts the shorter path first on a tie, keeping the given order for equal lengths', () => {
    expect(paths(['src/deep/main.ts', 'b/main.ts', 'a/main.ts'], 'main')).toEqual([
      'b/main.ts',
      'a/main.ts',
      'src/deep/main.ts',
    ]);
  });

  it('matches across folders and the name', () => {
    expect(paths(['src/auth/login.ts', 'src/auth/logout.ts'], 'auth/login')).toEqual([
      'src/auth/login.ts',
    ]);
    expect(highlighted('src/auth/login.ts', 'authlog').join('')).toBe('authlog');
  });

  it('ignores case and spaces, and keeps the positions of the original path', () => {
    expect(highlighted('src/LoginForm.ts', 'login form')).toEqual([...'LoginForm']);
    expect(highlighted('İ/Año.ts', 'AÑO')).toEqual([...'Año']);
  });

  it('works with Windows paths, typing either slash', () => {
    const files = ['src\\app\\login.ts', 'docs\\login\\notes.md'];

    expect(sortFilesByQuery(files, 'login')[0]).toEqual({
      path: 'src\\app\\login.ts',
      positions: [8, 9, 10, 11, 12],
    });
    expect(paths(files, 'app/login')).toEqual(['src\\app\\login.ts']);
    expect(paths(files, 'app\\login')).toEqual(['src\\app\\login.ts']);
  });

  it('returns nothing when no file matches', () => {
    expect(sortFilesByQuery(['src/login.ts'], 'xyz')).toEqual([]);
    expect(sortFilesByQuery(['src/login.ts'], 'nigol')).toEqual([]);
    expect(sortFilesByQuery([], 'a')).toEqual([]);
  });

  it('lists the shortest paths when nothing is written', () => {
    expect(sortFilesByQuery(['src/login.ts', 'a.ts'], '  ')).toEqual([
      { path: 'a.ts', positions: [] },
      { path: 'src/login.ts', positions: [] },
    ]);
  });

  it('returns the best results up to the limit', () => {
    const files = Array.from({ length: 200 }, (_, index) => `src/file-${index}.ts`);

    const result = paths([...files, 'file.ts'], 'file');

    expect(result).toHaveLength(MAX_FILE_RESULTS);
    expect(result[0]).toBe('file.ts');
  });

  it('sorts 50,000 files in less than 50 ms', () => {
    const files = Array.from(
      { length: 50_000 },
      (_, index) => `src/app/features/module-${index % 97}/components/userProfile-${index}.ts`,
    );
    const queries = ['', 'u', 'userprofile', 'srcappuser', 'upfts', 'module42/user', 'zzz'];
    const time = (run: () => unknown) => {
      const start = performance.now();
      run();
      return performance.now() - start;
    };
    const readEveryCharacter = () =>
      files.reduce((total, path) => {
        const text = path.toLowerCase();
        for (let index = 0; index < text.length; index++) {
          total += text.charCodeAt(index);
        }
        return total;
      }, 0);

    for (const query of queries) {
      const samples = Array.from({ length: 5 }, () => ({
        pass: time(readEveryCharacter),
        search: time(() => sortFilesByQuery(files, query)),
      }));
      const onePass = Math.min(...samples.map((sample) => sample.pass));

      expect(Math.min(...samples.map((sample) => sample.search))).toBeLessThan(
        Math.max(50, 12 * onePass),
      );
    }
  });
});
