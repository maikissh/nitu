import { Language } from '@codemirror/language';
import { classHighlighter, highlightTree } from '@lezer/highlight';

import { LanguageId, languageOf, loadLanguage } from './editor-languages';

const FILES: [string, LanguageId][] = [
  ['a.ts', 'typescript'],
  ['a.tsx', 'tsx'],
  ['a.js', 'javascript'],
  ['a.mjs', 'javascript'],
  ['a.jsx', 'jsx'],
  ['a.component.html', 'angular'],
  ['a.css', 'css'],
  ['a.scss', 'scss'],
  ['A.java', 'java'],
  ['package.json', 'json'],
  ['README.MD', 'markdown'],
  ['pom.xml', 'xml'],
  ['logo.svg', 'xml'],
  ['ci.yml', 'yaml'],
  ['ci.yaml', 'yaml'],
];

describe('languageOf', () => {
  it.each(FILES)('reads the language of %s from its extension', (name, language) => {
    expect(languageOf(`/p/${name}`)).toBe(language);
    expect(languageOf(`C:\\p\\${name}`)).toBe(language);
  });

  it.each(['/p/Makefile', '/p/ts', '/p/a.rs', '/p/a.ts/notas', 'C:\\p.js\\LEEME', '/p/a.'])(
    'treats %s as plain text',
    (path) => {
      expect(languageOf(path)).toBeNull();
    },
  );
});

describe('loadLanguage', () => {
  it.each(FILES)('loads a language for %s', async (name) => {
    expect(await loadLanguage(`/p/${name}`)).toBeInstanceOf(Language);
  });

  it('loads nothing for plain text', async () => {
    expect(await loadLanguage('/p/a.txt')).toEqual([]);
  });

  it.each(['.gitignore', '.env.local', 'Dockerfile', 'run.sh', 'Cargo.toml'])(
    'marks the lines of %s that start with # as comments',
    async (name) => {
      const language = (await loadLanguage(`/p/${name}`)) as Language;
      const comments: string[] = [];
      const text = '# note\nvalue # not this\n  # indented';
      highlightTree(language.parser.parse(text), classHighlighter, (from, to, classes) => {
        if (classes === 'tok-comment') {
          comments.push(text.slice(from, to).trim());
        }
      });

      expect(comments).toEqual(['# note', '# indented']);
    },
  );
});
