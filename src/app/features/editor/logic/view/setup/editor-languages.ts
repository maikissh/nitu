import { Extension } from '@codemirror/state';

import { fileName } from '../../../../../data/values/paths/file-paths';

export type LanguageId = keyof typeof LOADERS;

const LOADERS = {
  typescript: async () => (await import('@codemirror/lang-javascript')).typescriptLanguage,
  tsx: async () => (await import('@codemirror/lang-javascript')).tsxLanguage,
  javascript: async () => (await import('@codemirror/lang-javascript')).javascriptLanguage,
  jsx: async () => (await import('@codemirror/lang-javascript')).jsxLanguage,
  angular: async () => (await import('@codemirror/lang-angular')).angularLanguage,
  css: async () => (await import('@codemirror/lang-css')).cssLanguage,
  scss: async () => (await import('@codemirror/lang-sass')).sassLanguage,
  java: async () => (await import('@codemirror/lang-java')).javaLanguage,
  json: async () => (await import('@codemirror/lang-json')).jsonLanguage,
  markdown: async () => (await import('@codemirror/lang-markdown')).markdownLanguage,
  xml: async () => (await import('@codemirror/lang-xml')).xmlLanguage,
  yaml: async () => (await import('@codemirror/lang-yaml')).yamlLanguage,
} satisfies Record<string, () => Promise<Extension>>;

const EXTENSIONS = new Map<string, LanguageId>([
  ['ts', 'typescript'],
  ['mts', 'typescript'],
  ['cts', 'typescript'],
  ['tsx', 'tsx'],
  ['js', 'javascript'],
  ['mjs', 'javascript'],
  ['cjs', 'javascript'],
  ['jsx', 'jsx'],
  ['html', 'angular'],
  ['htm', 'angular'],
  ['css', 'css'],
  ['scss', 'scss'],
  ['java', 'java'],
  ['json', 'json'],
  ['md', 'markdown'],
  ['markdown', 'markdown'],
  ['xml', 'xml'],
  ['svg', 'xml'],
  ['yaml', 'yaml'],
  ['yml', 'yaml'],
]);

const HASH_COMMENT_FILES =
  /^(\.(git|docker|npm|prettier|eslint)ignore|\.gitattributes|\.editorconfig|\.env(\..+)?|dockerfile|makefile|.+\.(sh|bash|zsh|fish|toml|properties|conf))$/i;

async function hashComments(): Promise<Extension> {
  const { StreamLanguage } = await import('@codemirror/language');
  return StreamLanguage.define({
    token: (stream) => {
      const comment = stream.sol() && stream.match(/^\s*#/);
      stream.skipToEnd();
      return comment ? 'comment' : null;
    },
  });
}

export function languageOf(path: string): LanguageId | null {
  const name = fileName(path);
  const dot = name.lastIndexOf('.');
  return (dot < 0 ? undefined : EXTENSIONS.get(name.slice(dot + 1).toLowerCase())) ?? null;
}

export async function loadLanguage(path: string): Promise<Extension> {
  const id = languageOf(path);
  if (id) {
    return LOADERS[id]();
  }
  return HASH_COMMENT_FILES.test(fileName(path)) ? hashComments() : [];
}
