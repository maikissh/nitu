import { AppData, LanguageId } from '../../models';
import { createInitialData } from '../../storage/initial-data';
import { parseStoredData } from '../../storage/stored-data';
import {
  addLanguages,
  removeLanguages,
  setAskErrorCheck,
  setLanguagesChosen,
} from './language-settings';

describe('language settings', () => {
  const data: AppData = { ...createInitialData(), languages: ['typescript'] };

  it('adds and removes languages without touching the data it receives', () => {
    expect(addLanguages(data, ['javascript', 'typescript'])?.languages).toEqual([
      'typescript',
      'javascript',
    ]);
    expect(removeLanguages(data, ['typescript'])?.languages).toEqual([]);
    expect(data.languages).toEqual(['typescript']);
  });

  it('gives null when nothing changes or the language is unknown', () => {
    expect(addLanguages(data, ['typescript'])).toBeNull();
    expect(addLanguages(data, ['cobol' as LanguageId])).toBeNull();
    expect(removeLanguages(data, ['java'])).toBeNull();
  });

  it('is read back, discarding what is unknown and keeping the rest', () => {
    const stored = setAskErrorCheck(setLanguagesChosen(data), true)!;
    const read = parseStoredData({
      ...stored,
      languages: ['typescript', 'cobol', 4, 'typescript'],
      projects: [{ path: '/code', tabs: [], activeTab: null, checkErrors: false }],
    });

    expect(read?.languages).toEqual(['typescript']);
    expect(read?.languagesChosen).toBe(true);
    expect(read?.askErrorCheck).toBe(true);
    expect(read?.projects[0].checkErrors).toBe(false);
  });

  it('starts with nothing chosen and without asking', () => {
    const read = parseStoredData({ ...createInitialData(), askErrorCheck: 'no', languages: 'ts' });

    expect(read?.languages).toBeUndefined();
    expect(read?.languagesChosen).toBeUndefined();
    expect(read?.askErrorCheck).toBeUndefined();
  });
});
