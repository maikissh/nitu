import { createInitialData } from '../../storage/initial-data';
import {
  addOwnWord,
  checkedLanguages,
  cleanOwnWords,
  isOwnWord,
  removeOwnWord,
} from './spelling-settings';

describe('checkedLanguages', () => {
  it('gives the languages to check for each choice', () => {
    expect(checkedLanguages('es')).toEqual(['es']);
    expect(checkedLanguages('en')).toEqual(['en']);
    expect(checkedLanguages('both')).toEqual(['es', 'en']);
  });
});

describe('isOwnWord', () => {
  it('compares without case', () => {
    expect(isOwnWord(['Nitu'], 'NITU')).toBe(true);
    expect(isOwnWord(['Ñandú'], 'ñandú')).toBe(true);
    expect(isOwnWord(['Nitu'], 'nit')).toBe(false);
  });
});

describe('cleanOwnWords', () => {
  it('drops what is not a word, empty or repeated', () => {
    expect(cleanOwnWords([' Nitu ', 'nitu', '  ', 3, null, 'tauri'])).toEqual(['Nitu', 'tauri']);
    expect(cleanOwnWords('nitu')).toEqual([]);
  });
});

describe('addOwnWord', () => {
  it('adds a word without the spaces around it', () => {
    const data = createInitialData();

    expect(addOwnWord(data, '  Nitu ')!.editor).toEqual({ ownWords: ['Nitu'] });
    expect(data).toEqual(createInitialData());
  });

  it.each(['', '   ', 'NITU', ' nitu '])('rejects "%s"', (word) => {
    const data = addOwnWord(createInitialData(), 'Nitu')!;

    expect(addOwnWord(data, word)).toBeNull();
    expect(data.editor).toEqual({ ownWords: ['Nitu'] });
  });
});

describe('removeOwnWord', () => {
  it('removes a word whatever its case', () => {
    const one = addOwnWord(createInitialData(), 'Nitu')!;
    const two = addOwnWord(one, 'tauri')!;

    expect(removeOwnWord(two, ' NITU ')!.editor).toEqual({ ownWords: ['tauri'] });
    expect(removeOwnWord(one, 'nitu')).toEqual(createInitialData());
    expect(two.editor).toEqual({ ownWords: ['Nitu', 'tauri'] });
  });

  it('rejects a word that is not there', () => {
    expect(removeOwnWord(createInitialData(), 'Nitu')).toBeNull();
  });
});
