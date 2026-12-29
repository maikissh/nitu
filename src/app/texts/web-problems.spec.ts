import { useLocale } from './texts';
import { isWebProblem, problemMessage } from './web-problems';

describe('web problems', () => {
  afterEach(() => useLocale('es'));

  it('says the problem of a code and its data in the active language', () => {
    const error = { message: '', problem: { code: 'unclosedTag', tag: 'span' } };

    expect(problemMessage(error)).toBe('Falta cerrar la etiqueta <span>.');

    useLocale('en');
    expect(problemMessage(error)).toBe('The <span> tag isn’t closed.');
  });

  it('adds the file where Sass found it and shows what it does not know as it is', () => {
    const problem = { code: 'sass', detail: 'This file is already being loaded.', file: '_a.scss' };

    expect(problemMessage({ message: '', problem })).toBe('Sass: This file is already being loaded. (en _a.scss)');
  });

  it('keeps the message of the other errors', () => {
    expect(isWebProblem({ code: 'other' })).toBe(false);
    expect(problemMessage({ message: 'Cannot find name' })).toBe('Cannot find name');
  });
});
