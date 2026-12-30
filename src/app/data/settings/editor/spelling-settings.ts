import { AppData, Locale, SpellingLanguage } from '../../models';
import { editorSettings, setEditorSettings } from './editor-settings';

const CHECKED_LANGUAGES: Record<SpellingLanguage, readonly Locale[]> = {
  es: ['es'],
  en: ['en'],
  both: ['es', 'en'],
};

export function checkedLanguages(language: SpellingLanguage): readonly Locale[] {
  return CHECKED_LANGUAGES[language];
}

export function isOwnWord(ownWords: readonly string[], word: string): boolean {
  const wanted = comparableWord(word);
  return ownWords.some((own) => comparableWord(own) === wanted);
}

export function cleanOwnWords(words: unknown): string[] {
  return (Array.isArray(words) ? words : []).reduce<string[]>(
    (result, word) => (typeof word === 'string' ? (withWord(result, word) ?? result) : result),
    [],
  );
}

export function addOwnWord(data: AppData, word: string): AppData | null {
  const ownWords = withWord(editorSettings(data).ownWords, word);
  return ownWords ? setEditorSettings(data, { ownWords }) : null;
}

export function removeOwnWord(data: AppData, word: string): AppData | null {
  const { ownWords } = editorSettings(data);
  const wanted = comparableWord(word);
  const kept = ownWords.filter((own) => comparableWord(own) !== wanted);
  return kept.length < ownWords.length ? setEditorSettings(data, { ownWords: kept }) : null;
}

function withWord(words: readonly string[], word: string): string[] | null {
  const added = word.trim();
  return added && !isOwnWord(words, added) ? [...words, added] : null;
}

function comparableWord(word: string): string {
  return word.trim().toLowerCase();
}
