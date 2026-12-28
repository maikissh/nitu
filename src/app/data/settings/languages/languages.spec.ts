import {
  LANGUAGES,
  activationFor,
  formatDependency,
  languageOfPath,
  languagesUsedBy,
  removalFor,
} from './languages';

describe('languages', () => {
  it('offers only the ones that already work and shares packages between some', () => {
    const offered = LANGUAGES.filter((language) => language.available).map(({ id }) => id);
    const packageOf = (id: string) => LANGUAGES.find((language) => language.id === id)!.package;

    expect(offered).toEqual([
      'typescript',
      'javascript',
      'html',
      'css',
      'scss',
      'java',
      'angular',
      'spring-boot',
    ]);
    expect(packageOf('javascript')).toBe(packageOf('typescript'));
    expect(packageOf('scss')).not.toBe(packageOf('css'));
    expect(packageOf('spring-boot')).toBe(packageOf('java'));
  });

  it('brings what a language needs when it is turned on', () => {
    expect(activationFor('angular', new Set())).toEqual(['typescript', 'angular']);
    expect(activationFor('angular', new Set(['typescript']))).toEqual(['angular']);
    expect(activationFor('spring-boot', new Set())).toEqual(['java', 'spring-boot']);
    expect(activationFor('typescript', new Set())).toEqual(['typescript']);
  });

  it('takes away what needs a language when it is removed', () => {
    expect(removalFor('typescript', new Set(['typescript', 'angular']))).toEqual([
      'typescript',
      'angular',
    ]);
    expect(removalFor('typescript', new Set(['typescript']))).toEqual(['typescript']);
    expect(removalFor('angular', new Set(['typescript', 'angular']))).toEqual(['angular']);
  });

  it('says who needs whom', () => {
    expect(formatDependency(['typescript', 'angular'])).toBe('Angular necesita TypeScript.');
  });

  it('tells the language of a file by its extension', () => {
    expect(['a.ts', 'a.TSX', 'a.mts'].map(languageOfPath)).toEqual(new Array(3).fill('typescript'));
    expect(['a.js', 'a.jsx', 'a.cjs'].map(languageOfPath)).toEqual(new Array(3).fill('javascript'));
    expect(['a.HTML', 'a.css', '_a.scss'].map(languageOfPath)).toEqual(['html', 'css', 'scss']);
    expect(['a.json', 'ts', 'a.md', 'a.min.css'].map(languageOfPath)).toEqual(new Array(4).fill(null));
    expect([...languagesUsedBy(['src/a b.ts', 'C:\\x\\b.js', 'c.md'])]).toEqual([
      'typescript',
      'javascript',
    ]);
  });
});
