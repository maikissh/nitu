import { languageOf } from './editor-languages';

export type ViewKind = 'markdown' | 'html';

export function viewKindOf(path: string): ViewKind | null {
  const language = languageOf(path);
  if (language === 'markdown') {
    return 'markdown';
  }
  return language === 'angular' ? 'html' : null;
}
