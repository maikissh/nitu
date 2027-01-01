import { AppData, EditorSettings, SpellingLanguage } from '../../models';
import { DEFAULT_FONT_SIZE, isFontSize } from '../appearance/scale/font-sizes';

export const TAB_SIZES: readonly number[] = [2, 4, 8];

const SPELLING_LANGUAGES: readonly SpellingLanguage[] = ['es', 'en', 'both'];

const DEFAULTS: EditorSettings = {
  fontSize: DEFAULT_FONT_SIZE,
  lineWrapping: true,
  tabSize: null,
  spellCheck: true,
  spellingLanguage: null,
  ownWords: [],
};

export function isTabSize(value: unknown): value is number {
  return TAB_SIZES.includes(value as number);
}

export function isSpellingLanguage(value: unknown): value is SpellingLanguage {
  return SPELLING_LANGUAGES.includes(value as SpellingLanguage);
}

export function editorSettings(data: AppData): EditorSettings {
  return { ...DEFAULTS, ...data.editor };
}

export function setEditorSettings(data: AppData, changes: Partial<EditorSettings>): AppData | null {
  const next = { ...editorSettings(data), ...changes };
  if (
    !isFontSize(next.fontSize) ||
    (next.tabSize !== null && !isTabSize(next.tabSize)) ||
    (next.spellingLanguage !== null && !isSpellingLanguage(next.spellingLanguage))
  ) {
    return null;
  }
  const editor = {
    ...(next.fontSize === DEFAULTS.fontSize ? {} : { fontSize: next.fontSize }),
    ...(next.lineWrapping ? {} : { lineWrapping: false }),
    ...(next.tabSize === null ? {} : { tabSize: next.tabSize }),
    ...(next.spellCheck ? {} : { spellCheck: false }),
    ...(next.spellingLanguage === null ? {} : { spellingLanguage: next.spellingLanguage }),
    ...(next.ownWords.length ? { ownWords: next.ownWords } : {}),
  };
  const { editor: _, ...rest } = data;
  return Object.keys(editor).length ? { ...rest, editor } : rest;
}
