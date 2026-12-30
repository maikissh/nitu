import { TestBed } from '@angular/core/testing';
import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';

import { CheckedWords } from './checked-words';

describe('CheckedWords', () => {
  const asked: unknown[] = [];

  beforeEach(() => {
    asked.length = 0;
    mockIPC((_, args) => {
      const { words } = args as { words: string[] };
      asked.push(words);
      return words.filter((word) => word !== 'uno');
    });
  });

  afterEach(() => clearMocks());

  it('asks once for each word and language and skips the own words', async () => {
    const checked = TestBed.inject(CheckedWords);

    await expect(checked.spellingFor(['es'], []).misspelled(['uno', 'vurro'])).resolves.toEqual([
      'vurro',
    ]);
    await expect(
      checked.spellingFor(['es'], ['Vurro']).misspelled(['uno', 'vurro', 'baka']),
    ).resolves.toEqual(['baka']);
    await checked.spellingFor(['en'], []).misspelled(['uno']);

    expect(asked).toEqual([['uno', 'vurro'], ['baka'], ['uno']]);
  });
});
