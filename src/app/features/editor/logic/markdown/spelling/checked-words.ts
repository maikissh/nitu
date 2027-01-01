import { Injectable } from '@angular/core';

import { Locale } from '../../../../../data/models';
import { checkSpelling } from '../../../../../data/settings/editor/spell-checker';
import { isOwnWord } from '../../../../../data/settings/editor/spelling-settings';
import { Spelling } from './spelling-marks';

@Injectable({ providedIn: 'root' })
export class CheckedWords {
  private readonly answers = new Map<string, Map<string, boolean>>();

  spellingFor(languages: readonly Locale[], ownWords: readonly string[]): Spelling {
    return {
      misspelled: async (words) =>
        (await this.misspelled(languages, words)).filter((word) => !isOwnWord(ownWords, word)),
    };
  }

  private async misspelled(
    languages: readonly Locale[],
    words: readonly string[],
  ): Promise<string[]> {
    const key = languages.join();
    const known = this.answers.get(key) ?? new Map<string, boolean>();
    this.answers.set(key, known);
    const unknown = words.filter((word) => !known.has(word));
    if (unknown.length) {
      const wrong = new Set(await checkSpelling(languages, unknown));
      unknown.forEach((word) => known.set(word, wrong.has(word)));
    }
    return words.filter((word) => known.get(word));
  }
}
