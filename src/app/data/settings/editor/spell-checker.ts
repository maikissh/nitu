import { invoke } from '@tauri-apps/api/core';

import { Locale } from '../../models';

export function checkSpelling(languages: readonly Locale[], words: readonly string[]): Promise<string[]> {
  return invoke<string[]>('check_spelling', { languages, words });
}

export function suggestSpelling(languages: readonly Locale[], word: string): Promise<string[]> {
  return invoke<string[]>('suggest_spelling', { languages, word });
}
