import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';

import { checkSpelling, suggestSpelling } from './spell-checker';

describe('spell checker', () => {
  afterEach(() => clearMocks());

  it('asks for the misspelled words and for suggestions', async () => {
    const calls: unknown[] = [];
    mockIPC((command, args) => {
      calls.push([command, args]);
      return command === 'check_spelling' ? ['vurro'] : ['burro'];
    });

    await expect(checkSpelling(['es'], ['burro', 'vurro'])).resolves.toEqual(['vurro']);
    await expect(suggestSpelling(['es', 'en'], 'vurro')).resolves.toEqual(['burro']);
    expect(calls).toEqual([
      ['check_spelling', { languages: ['es'], words: ['burro', 'vurro'] }],
      ['suggest_spelling', { languages: ['es', 'en'], word: 'vurro' }],
    ]);
  });

  it('passes on the failure', async () => {
    mockIPC(() => Promise.reject({ code: 'spellingUnavailable' }));

    await expect(checkSpelling(['en'], ['word'])).rejects.toEqual({ code: 'spellingUnavailable' });
  });
});
